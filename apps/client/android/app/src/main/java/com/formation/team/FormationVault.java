package com.formation.team;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.SecureRandom;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

import org.json.JSONObject;

final class FormationVault {
    private static final String BIOMETRIC_ALIAS = "formation.biometric.v1";
    private static final String CACHE_ALIAS = "formation.cache.v1";
    private static final String STORE = "AndroidKeyStore";
    private final SharedPreferences prefs;
    private final SharedPreferences records;
    private SecretKey sessionKey;
    private String account;

    FormationVault(Context context) {
        prefs = context.getSharedPreferences("formation.session", Context.MODE_PRIVATE);
        records = context.getSharedPreferences("formation.records", Context.MODE_PRIVATE);
    }

    private static KeyStore keyStore() throws Exception {
        KeyStore store = KeyStore.getInstance(STORE);
        store.load(null);
        return store;
    }

    private static SecretKey key(String alias, boolean biometric) throws Exception {
        KeyStore store = keyStore();
        SecretKey existing = (SecretKey) store.getKey(alias, null);
        if (existing != null) return existing;
        KeyGenParameterSpec.Builder options = new KeyGenParameterSpec.Builder(alias,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE);
        if (biometric) {
            options.setUserAuthenticationRequired(true).setInvalidatedByBiometricEnrollment(true);
            if (Build.VERSION.SDK_INT >= 30) {
                options.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
            } else {
                options.setUserAuthenticationValidityDurationSeconds(-1);
            }
        }
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, STORE);
        generator.init(options.build());
        return generator.generateKey();
    }

    private static String encode(byte[] data) {
        return Base64.encodeToString(data, Base64.NO_WRAP);
    }

    private static byte[] decode(String data) {
        return Base64.decode(data, Base64.NO_WRAP);
    }

    private static Cipher encrypt(SecretKey key) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key);
        return cipher;
    }

    private static Cipher decrypt(SecretKey key, String iv) throws Exception {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, decode(iv)));
        return cipher;
    }

    private static String seal(SecretKey key, String input) throws Exception {
        Cipher cipher = encrypt(key);
        return encode(cipher.getIV()) + "." + encode(cipher.doFinal(input.getBytes(StandardCharsets.UTF_8)));
    }

    private static String unseal(SecretKey key, String text) throws Exception {
        String[] parts = text.split("\\.", 2);
        return new String(decrypt(key, parts[0]).doFinal(decode(parts[1])), StandardCharsets.UTF_8);
    }

    synchronized boolean hasSession() {
        return prefs.contains("wrapped") && prefs.contains("iv") && prefs.contains("session");
    }

    synchronized Cipher prepareEnrollment() throws Exception {
        return encrypt(key(BIOMETRIC_ALIAS, true));
    }

    synchronized Cipher prepareUnlock() throws Exception {
        return decrypt(key(BIOMETRIC_ALIAS, true), prefs.getString("iv", ""));
    }

    synchronized void enroll(Cipher approved, JSONObject session) throws Exception {
        byte[] raw = new byte[32];
        new SecureRandom().nextBytes(raw);
        SecretKey dataKey = new SecretKeySpec(raw, "AES");
        String wrapped = encode(approved.doFinal(raw));
        String sealed = seal(dataKey, session.toString());
        if (!prefs.edit().putString("wrapped", wrapped).putString("iv", encode(approved.getIV()))
                .putString("account", session.getString("key"))
                .putString("session", sealed).commit()) {
            throw new IllegalStateException("Could not save biometric session");
        }
        sessionKey = dataKey;
        account = session.getString("key");
    }

    synchronized JSONObject unlock(Cipher approved) throws Exception {
        SecretKey dataKey = new SecretKeySpec(approved.doFinal(decode(prefs.getString("wrapped", ""))), "AES");
        JSONObject session = new JSONObject(unseal(dataKey, prefs.getString("session", "")));
        sessionKey = dataKey;
        account = session.getString("key");
        return session;
    }

    synchronized void update(JSONObject session) throws Exception {
        String current = session.getString("key");
        String enrolled = prefs.getString("account", current);
        if (!enrolled.equals(current)) {
            forget();
        } else if (sessionKey != null && account.equals(current)) {
            if (!prefs.edit().putString("session", seal(sessionKey, session.toString())).commit()) {
                throw new IllegalStateException("Could not update biometric session");
            }
        }
    }

    synchronized void forget() throws Exception {
        sessionKey = null;
        account = null;
        if (!prefs.edit().clear().commit()) throw new IllegalStateException("Could not clear biometric session");
        keyStore().deleteEntry(BIOMETRIC_ALIAS);
    }

    synchronized void write(String id, String data) throws Exception {
        if (!records.edit().putString(id, seal(key(CACHE_ALIAS, false), data)).commit()) {
            throw new IllegalStateException("Could not save device record");
        }
    }

    synchronized String read(String id) throws Exception {
        String text = records.getString(id, null);
        return text == null ? null : unseal(key(CACHE_ALIAS, false), text);
    }

    synchronized void remove(String id) {
        records.edit().remove(id).apply();
    }
}
