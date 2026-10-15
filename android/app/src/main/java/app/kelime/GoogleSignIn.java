package app.kelime;

import android.os.CancellationSignal;

import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialException;

import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

/**
 * "Google ile devam et" in the app. Google doesn't allow its sign-in page inside a WebView, so the
 * page asks the app (KelimeApp.googleSignIn(clientId)); this shows the phone's own Google account
 * picker (Credential Manager) and hands Google's ID token back to the page through
 * window.__kelimeGoogle(token) ('' when cancelled or not possible). The server checks the token
 * (/api/auth/google). clientId is the site's Web client ID (GOOGLE_CLIENT_ID on the server); the
 * app's own Android OAuth client (package + signing SHA-1) must exist in the same Google Cloud project.
 */
final class GoogleSignIn {

    private final MainActivity activity;
    private boolean busy;

    GoogleSignIn(MainActivity activity) {
        this.activity = activity;
    }

    /** On the main thread. */
    void start(String clientId) {
        if (clientId == null || !clientId.matches("[0-9A-Za-z._-]{10,200}\\.apps\\.googleusercontent\\.com")) {
            answer("");
            return;
        }
        if (busy) return;
        busy = true;
        try {
            GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(clientId).build();
            GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
            CredentialManager.create(activity).getCredentialAsync(
                    activity,
                    request,
                    new CancellationSignal(),
                    activity::runOnUiThread,
                    new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override
                        public void onResult(GetCredentialResponse result) {
                            busy = false;
                            answer(tokenOf(result.getCredential()));
                        }

                        @Override
                        public void onError(GetCredentialException e) {
                            busy = false;
                            answer("");
                        }
                    });
        } catch (RuntimeException e) {
            // no Google Play services on this phone, or an old one
            busy = false;
            answer("");
        }
    }

    private static String tokenOf(Credential credential) {
        if (!(credential instanceof CustomCredential)) return "";
        if (!GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) return "";
        try {
            return GoogleIdTokenCredential.createFrom(credential.getData()).getIdToken();
        } catch (Exception e) {
            return "";
        }
    }

    private void answer(String token) {
        // a JWT has only letters, digits, '-', '_' and '.': safe inside the quotes
        String safe = token != null && token.matches("[A-Za-z0-9._-]*") ? token : "";
        activity.runJs("window.__kelimeGoogle && window.__kelimeGoogle('" + safe + "')");
    }
}
