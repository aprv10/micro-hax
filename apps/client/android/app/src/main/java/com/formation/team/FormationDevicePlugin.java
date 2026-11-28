package com.formation.team;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.speech.RecognizerIntent;
import android.text.InputFilter;
import android.text.InputType;
import android.view.ContextThemeWrapper;
import android.view.View;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import androidx.activity.result.ActivityResult;
import androidx.appcompat.app.AlertDialog;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning;

import java.util.ArrayList;
import javax.crypto.Cipher;

@CapacitorPlugin(name = "FormationDevice")
public class FormationDevicePlugin extends Plugin {
    private FormationVault vault;
    private boolean dark;
    private boolean biometricPending;

    @Override
    public void load() {
        vault = new FormationVault(getContext());
    }

    private static JSObject result(String key, Object value) {
        JSObject result = new JSObject();
        result.put(key, value);
        return result;
    }

    @PluginMethod
    public void scanQr(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                GmsBarcodeScannerOptions options = new GmsBarcodeScannerOptions.Builder()
                    .setBarcodeFormats(Barcode.FORMAT_QR_CODE).enableAutoZoom().build();
                GmsBarcodeScanning.getClient(getActivity(), options).startScan()
                    .addOnSuccessListener(barcode -> {
                        String value = barcode.getRawValue();
                        if (value == null || value.trim().isEmpty()) call.reject("No join code was found.");
                        else call.resolve(result("value", value));
                    })
                    .addOnCanceledListener(() -> call.reject("QR scan cancelled.", "CANCELLED"))
                    .addOnFailureListener(error -> call.reject("The scanner is unavailable. Paste the join link instead."));
            } catch (RuntimeException error) {
                call.reject("The scanner is unavailable. Paste the join link instead.");
            }
        });
    }

    @PluginMethod
    public void dictate(PluginCall call) {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            .putExtra(RecognizerIntent.EXTRA_PROMPT, "Describe your idea");
        try {
            startActivityForResult(call, intent, "voiceResult");
        } catch (ActivityNotFoundException | SecurityException error) {
            call.reject("Speech recognition is unavailable. You can type your idea.");
        }
    }

    @ActivityCallback
    private void voiceResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("Voice input cancelled or unavailable.", "CANCELLED");
            return;
        }
        ArrayList<String> words = result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        if (words == null || words.isEmpty()) call.reject("No speech was recognised. Try again or type it.");
        else call.resolve(result("value", words.get(0)));
    }

    @PluginMethod
    public void theme(PluginCall call) {
        dark = Boolean.TRUE.equals(call.getBoolean("dark"));
        getActivity().runOnUiThread(() -> {
            WindowInsetsControllerCompat bars = new WindowInsetsControllerCompat(
                getActivity().getWindow(), getActivity().getWindow().getDecorView());
            bars.setAppearanceLightStatusBars(!dark);
            bars.setAppearanceLightNavigationBars(!dark);
            call.resolve();
        });
    }

    private EditText field(ContextThemeWrapper context, LinearLayout list, String title,
                           String value, int limit, boolean multiline, boolean readOnly) {
        TextView label = new TextView(context);
        label.setText(title);
        list.addView(label);
        EditText field = new EditText(context);
        field.setId(View.generateViewId());
        label.setLabelFor(field.getId());
        field.setText(value);
        field.setEnabled(!readOnly);
        field.setFilters(new InputFilter[] {new InputFilter.LengthFilter(limit)});
        if (multiline) {
            field.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
            field.setMinLines(2);
        } else {
            field.setSingleLine();
        }
        list.addView(field);
        return field;
    }

    @PluginMethod
    public void profile(PluginCall call) {
        JSObject profile = call.getObject("profile");
        if (profile == null) {
            call.reject("Your profile is unavailable.");
            return;
        }
        boolean readOnly = Boolean.TRUE.equals(call.getBoolean("readOnly"));
        getActivity().runOnUiThread(() -> {
            ContextThemeWrapper context = new ContextThemeWrapper(getActivity(), dark
                ? androidx.appcompat.R.style.Theme_AppCompat_Dialog_Alert
                : androidx.appcompat.R.style.Theme_AppCompat_Light_Dialog_Alert);
            int padding = (int) (22 * context.getResources().getDisplayMetrics().density);
            LinearLayout list = new LinearLayout(context);
            list.setOrientation(LinearLayout.VERTICAL);
            list.setPadding(padding, padding / 2, padding, 0);
            ScrollView scroll = new ScrollView(context);
            scroll.addView(list);
            EditText name = field(context, list, "Name", profile.optString("name"), 80, false, readOnly);
            EditText bio = field(context, list, "Bio", profile.optString("bio"), 500, true, readOnly);
            EditText interests = field(context, list, "Interests", profile.optString("interests"), 200, false, readOnly);
            TextView summary = new TextView(context);
            summary.setText(profile.optString("summary"));
            summary.setPadding(0, padding / 2, 0, padding);
            list.addView(summary);
            AlertDialog.Builder builder = new AlertDialog.Builder(context)
                .setTitle(readOnly ? "Saved profile" : "Your profile").setView(scroll)
                .setNegativeButton(readOnly ? "Close" : "Cancel", (dialog, which) -> call.resolve(result("changed", false)))
                .setOnCancelListener(dialog -> call.resolve(result("changed", false)));
            if (!readOnly) builder.setPositiveButton("Save changes", null);
            AlertDialog dialog = builder.create();
            dialog.setOnShowListener(ignored -> {
                if (readOnly) return;
                dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(button -> {
                    String value = name.getText().toString().trim();
                    if (value.isEmpty()) {
                        name.setError("Enter a name.");
                        return;
                    }
                    JSObject changes = result("changed", true);
                    changes.put("name", value);
                    changes.put("bio", bio.getText().toString());
                    changes.put("interests", interests.getText().toString());
                    call.resolve(changes);
                    dialog.dismiss();
                });
            });
            dialog.show();
        });
    }

    private boolean biometricAvailable() {
        return BiometricManager.from(getContext()).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)
            == BiometricManager.BIOMETRIC_SUCCESS;
    }

    @PluginMethod
    public void capabilities(PluginCall call) {
        JSObject state = result("biometrics", biometricAvailable());
        state.put("savedSession", vault.hasSession());
        state.put("push", getContext().getResources().getIdentifier("google_app_id", "string", getContext().getPackageName()) != 0);
        call.resolve(state);
    }

    private void prompt(PluginCall call, boolean enroll) {
        getActivity().runOnUiThread(() -> {
            if (biometricPending) {
                call.reject("A biometric prompt is already open.");
                return;
            }
            if (!biometricAvailable() || (!enroll && !vault.hasSession())) {
                call.reject("Biometric unlock is unavailable. Sign in normally.");
                return;
            }
            JSObject session = enroll ? call.getObject("session") : null;
            if (enroll && (session == null || session.optString("token").isEmpty() || session.optString("key").isEmpty())) {
                call.reject("Sign in before enabling biometric unlock.");
                return;
            }
            try {
                Cipher cipher = enroll ? vault.prepareEnrollment() : vault.prepareUnlock();
                BiometricPrompt prompt = new BiometricPrompt(getActivity(), ContextCompat.getMainExecutor(getContext()),
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override public void onAuthenticationError(int error, CharSequence message) {
                            biometricPending = false;
                            call.reject("Biometric unlock was cancelled or unavailable.", "CANCELLED");
                        }

                        @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult authentication) {
                            biometricPending = false;
                            try {
                                Cipher approved = authentication.getCryptoObject().getCipher();
                                if (enroll) {
                                    vault.enroll(approved, session);
                                    call.resolve();
                                } else {
                                    call.resolve(result("session", vault.unlock(approved)));
                                }
                            } catch (Exception error) {
                                call.reject("Could not open the saved sign-in. Sign in normally.");
                            }
                        }
                    });
                BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(enroll ? "Enable Formation unlock" : "Unlock Formation")
                    .setNegativeButtonText("Cancel")
                    .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG).build();
                biometricPending = true;
                prompt.authenticate(info, new BiometricPrompt.CryptoObject(cipher));
            } catch (Exception error) {
                biometricPending = false;
                call.reject("Biometric setup needs a fresh sign-in or is unavailable.");
            }
        });
    }

    @PluginMethod public void enroll(PluginCall call) { prompt(call, true); }
    @PluginMethod public void unlock(PluginCall call) { prompt(call, false); }

    @PluginMethod
    public void updateSession(PluginCall call) {
        try {
            JSObject session = call.getObject("session");
            if (session != null) vault.update(session);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not save the updated session.");
        }
    }

    @PluginMethod
    public void forgetSession(PluginCall call) {
        try {
            vault.forget();
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not clear the saved session.");
        }
    }

    private String storageId(PluginCall call) {
        String key = call.getString("key", "");
        if (!key.matches("formation\\.[a-zA-Z0-9_.:-]{1,150}")) {
            call.reject("Invalid device storage key.");
            return null;
        }
        return key;
    }

    @PluginMethod
    public void readRecord(PluginCall call) {
        String key = storageId(call);
        if (key == null) return;
        try {
            String value = vault.read(key);
            call.resolve(result("value", value));
        } catch (Exception error) {
            call.reject("The saved device data could not be read.");
        }
    }

    @PluginMethod
    public void writeRecord(PluginCall call) {
        String key = storageId(call);
        if (key == null) return;
        String value = call.getString("value", "");
        if (value.length() > 450000) {
            call.reject("There is too much data to save on this device.");
            return;
        }
        try {
            vault.write(key, value);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not save data on this device.");
        }
    }

    @PluginMethod
    public void removeRecord(PluginCall call) {
        String key = storageId(call);
        if (key == null) return;
        vault.remove(key);
        call.resolve();
    }
}
