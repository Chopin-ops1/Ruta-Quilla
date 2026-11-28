package me.rutaquilla.app.auth;

import android.content.Intent;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.auth.api.signin.GoogleSignInStatusCodes;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;

@CapacitorPlugin(name = "NativeGoogleAuth")
public class NativeGoogleAuthPlugin extends Plugin {

    private GoogleSignInClient buildClient(String serverClientId) {
        GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
            .requestIdToken(serverClientId)
            .requestEmail()
            .requestProfile()
            .build();
        return GoogleSignIn.getClient(getActivity(), gso);
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        String serverClientId = call.getString("serverClientId", "");
        if (serverClientId == null || serverClientId.trim().isEmpty()) {
            call.reject("El acceso con Google aún no está configurado.", "UNCONFIGURED");
            return;
        }
        if (getActivity() == null) {
            call.reject("Actividad no disponible", "NO_ACTIVITY");
            return;
        }

        final String cleanClientId = serverClientId.trim();
        GoogleSignInClient client = buildClient(cleanClientId);

        // Limpiar selección previa para permitir elegir cuenta sin fricción
        client.signOut().addOnCompleteListener(task -> {
            Intent signInIntent = client.getSignInIntent();
            startActivityForResult(call, signInIntent, "handleSignInResult");
        });
    }

    @ActivityCallback
    private void handleSignInResult(PluginCall call, ActivityResult result) {
        if (call == null) return;

        Intent data = result != null ? result.getData() : null;
        Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(data);
        try {
            GoogleSignInAccount account = task.getResult(ApiException.class);
            if (account == null || account.getIdToken() == null || account.getIdToken().trim().isEmpty()) {
                call.reject("Google no devolvió el token de verificación.", "NO_ID_TOKEN");
                return;
            }

            JSObject ret = new JSObject();
            ret.put("idToken", account.getIdToken());
            ret.put("email", account.getEmail() != null ? account.getEmail() : "");
            ret.put("name", account.getDisplayName() != null ? account.getDisplayName() : "");
            ret.put("photoUrl", account.getPhotoUrl() != null ? account.getPhotoUrl().toString() : "");
            call.resolve(ret);
        } catch (ApiException e) {
            int code = e.getStatusCode();
            if (code == GoogleSignInStatusCodes.SIGN_IN_CANCELLED || code == 12501) {
                call.reject("Inicio de sesión cancelado.", "CANCELLED");
                return;
            }
            call.reject("No pudimos iniciar sesión con Google (código " + code + ").", "GOOGLE_SIGN_IN_ERROR");
        }
    }

    @PluginMethod
    public void signOut(PluginCall call) {
        String serverClientId = call.getString("serverClientId", "");
        if (getActivity() != null && serverClientId != null && !serverClientId.trim().isEmpty()) {
            GoogleSignInClient client = buildClient(serverClientId.trim());
            client.signOut().addOnCompleteListener(task -> call.resolve());
            return;
        }
        call.resolve();
    }
}
