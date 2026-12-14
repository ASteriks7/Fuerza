package io.github.asteriks7.fuerza;

import android.content.Context;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Recibe los textos del widget desde la app y lo redibuja. */
@CapacitorPlugin(name = "Widget")
public class WidgetPlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        getContext()
            .getSharedPreferences(FuerzaWidget.PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString("week", call.getString("week", ""))
            .putString("last", call.getString("last", ""))
            .putString("extra", call.getString("extra", ""))
            .putString("badge", call.getString("badge", ""))
            .apply();
        FuerzaWidget.refreshAll(getContext());
        call.resolve();
    }
}
