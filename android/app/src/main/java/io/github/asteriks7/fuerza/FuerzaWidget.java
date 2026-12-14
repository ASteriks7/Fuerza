package io.github.asteriks7.fuerza;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/**
 * Widget de inicio: semana actual, último entrenamiento y total SBD. Los textos los prepara la app
 * (WidgetPlugin) y se guardan en SharedPreferences; tocar el widget abre Fuerza.
 */
public class FuerzaWidget extends AppWidgetProvider {
    static final String PREFS = "fuerza_widget";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, build(context));
    }

    static RemoteViews build(Context context) {
        SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_fuerza);
        v.setTextViewText(R.id.widget_week, p.getString("week", "Abre Fuerza para empezar"));
        v.setTextViewText(R.id.widget_last, p.getString("last", ""));
        v.setTextViewText(R.id.widget_extra, p.getString("extra", ""));
        v.setTextViewText(R.id.widget_badge, p.getString("badge", ""));

        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.widget_root, pi);
        return v;
    }

    /** Redibuja todos los widgets con los datos guardados. */
    static void refreshAll(Context context) {
        AppWidgetManager m = AppWidgetManager.getInstance(context);
        int[] ids = m.getAppWidgetIds(new ComponentName(context, FuerzaWidget.class));
        for (int id : ids) m.updateAppWidget(id, build(context));
    }
}
