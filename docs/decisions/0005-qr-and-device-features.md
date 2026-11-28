# QR joining and device features

## Join flow

The project lead issues an expiring, single-use code for an open role. The database stores the code's hash and expiry. A browser link puts the code after the URL fragment so it stays out of the page request. Both web and Android show the same review screen. Scanning and reviewing leave membership unchanged.

Confirmation uses the project lock shared with invitations and applications. It checks the code again and verifies the project, role, skills, shared time and available place. It stores the membership and marks the code used in one transaction. Joining again with the same code returns the original result for that student. Renaming or closing the role revokes its unused codes. Codes do not reserve places.

## Android integration

The Android build uses the same React views and API. Its native bridge opens the Google Code Scanner and the device's speech recognition activity. Users can paste a link or type an idea when a device service is unavailable. The native Profile screen reads name, bio, interests, skills and availability, and can edit the first three while online. Full profile editing remains available on the shared screen. The theme button also updates the Android system bar appearance. [Google Code Scanner](https://developers.google.com/ml-kit/vision/barcode-scanning/code-scanner) · [Capacitor Android plugin guide](https://capacitorjs.com/docs/plugins/android)

Users can opt into biometric unlock after signing in. Android Keystore requires biometric authentication to open the key that protects saved session tokens. A signed-in process can protect a refreshed token with the unlocked key. Signing out clears saved tokens and offline records. [Android biometric authentication](https://developer.android.com/identity/sign-in/biometric-auth)

The browser caches its app files through a service worker and stores selected API results by account. Android encrypts saved records using Android Keystore. The app can show saved profiles, project lists, workspaces and team plans. A draft stays on the device until the user creates the project online. The offline banner shows the last update time. The cache excludes invitations, QR codes and candidate search results.

The API saves team updates in the membership transaction. The Inbox Updates tab uses those records even during local testing. An optional Firebase worker sends notifications with a short message and a link allowed by the app. Tap handling routes to the workspace or Inbox. Push registration happens after permission is granted. Keep the service account file outside the repository. [Firebase HTTP v1 messaging](https://firebase.google.com/docs/cloud-messaging/send/v1-api) · [Capacitor push notifications](https://capacitorjs.com/docs/apis/push-notifications)

Android build and device verification are deferred. QR and offline flows can be checked in a desktop browser.
