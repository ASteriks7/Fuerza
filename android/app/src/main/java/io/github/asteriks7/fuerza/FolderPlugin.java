package io.github.asteriks7.fuerza;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.UriPermission;
import android.net.Uri;

import androidx.activity.result.ActivityResult;
import androidx.documentfile.provider.DocumentFile;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Escribe archivos en una carpeta que elige la persona (p. ej. su bóveda de Obsidian o una carpeta
 * sincronizada con Drive/Syncthing). Usa el selector de carpetas de Android (Storage Access
 * Framework) y guarda el permiso para que la app pueda volver a escribir sin preguntar.
 */
@CapacitorPlugin(name = "Folder")
public class FolderPlugin extends Plugin {

    private static final int RW = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;

    @PluginMethod
    public void pick(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(RW | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
        startActivityForResult(call, intent, "pickResult");
    }

    @ActivityCallback
    private void pickResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.reject("Cancelado", "CANCELLED");
            return;
        }
        Uri uri = data.getData();
        try {
            getContext().getContentResolver().takePersistableUriPermission(uri, RW);
        } catch (SecurityException e) {
            call.reject("No se pudo guardar el permiso de la carpeta: " + e.getMessage());
            return;
        }
        DocumentFile dir = DocumentFile.fromTreeUri(getContext(), uri);
        JSObject ret = new JSObject();
        ret.put("uri", uri.toString());
        ret.put("name", dir != null && dir.getName() != null ? dir.getName() : uri.getLastPathSegment());
        call.resolve(ret);
    }

    /** ¿Seguimos teniendo permiso de escritura en la carpeta? */
    @PluginMethod
    public void check(PluginCall call) {
        String uriStr = call.getString("uri");
        boolean ok = false;
        if (uriStr != null) {
            for (UriPermission p : getContext().getContentResolver().getPersistedUriPermissions()) {
                if (p.getUri().toString().equals(uriStr) && p.isWritePermission()) {
                    DocumentFile dir = DocumentFile.fromTreeUri(getContext(), p.getUri());
                    ok = dir != null && dir.exists() && dir.canWrite();
                    break;
                }
            }
        }
        JSObject ret = new JSObject();
        ret.put("ok", ok);
        call.resolve(ret);
    }

    /** Escribe (o sobrescribe) un archivo de texto en `path` dentro de la carpeta; crea las subcarpetas. */
    @PluginMethod
    public void write(PluginCall call) {
        final String uriStr = call.getString("uri");
        final String path = call.getString("path");
        final String text = call.getString("data", "");
        final String mime = call.getString("mime", "application/octet-stream");
        if (uriStr == null || path == null || path.trim().isEmpty()) {
            call.reject("Faltan la carpeta o la ruta");
            return;
        }
        new Thread(() -> {
            try {
                DocumentFile dir = DocumentFile.fromTreeUri(getContext(), Uri.parse(uriStr));
                if (dir == null || !dir.exists()) {
                    call.reject("La carpeta ya no existe o no hay permiso", "NO_ACCESS");
                    return;
                }
                String[] parts = path.split("/");
                for (int i = 0; i < parts.length - 1; i++) {
                    String part = parts[i].trim();
                    if (part.isEmpty()) continue;
                    DocumentFile next = dir.findFile(part);
                    if (next == null || !next.isDirectory()) next = dir.createDirectory(part);
                    if (next == null) {
                        call.reject("No se pudo crear la carpeta " + part);
                        return;
                    }
                    dir = next;
                }
                String name = parts[parts.length - 1];
                DocumentFile file = dir.findFile(name);
                if (file == null) file = dir.createFile(mime, name);
                if (file == null) {
                    call.reject("No se pudo crear el archivo " + name);
                    return;
                }
                ContentResolver resolver = getContext().getContentResolver();
                try (OutputStream os = resolver.openOutputStream(file.getUri(), "wt")) {
                    if (os == null) throw new Exception("Sin acceso de escritura");
                    os.write(text.getBytes(StandardCharsets.UTF_8));
                }
                JSObject ret = new JSObject();
                ret.put("name", file.getName());
                call.resolve(ret);
            } catch (SecurityException e) {
                call.reject("Sin permiso para escribir en la carpeta", "NO_ACCESS");
            } catch (Exception e) {
                call.reject("Error al escribir: " + e.getMessage());
            }
        }).start();
    }
}
