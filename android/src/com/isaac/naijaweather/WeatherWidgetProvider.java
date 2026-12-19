package com.isaac.naijaweather;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;

/** Home-screen widget: current weather for the selected LGA.
 *  Shows the last summary pushed from the app, then refreshes itself
 *  from Open-Meteo every 30 minutes. Tap opens the app. */
public class WeatherWidgetProvider extends AppWidgetProvider {
    static final String PREFS = "naija_widget";

    static void saveSummary(Context ctx, String json) {
        try {
            JSONObject o = new JSONObject(json);
            ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putString("place", o.optString("place", "Naija Weather"))
                .putString("temp", o.optString("temp", "--°"))
                .putString("icon", o.optString("icon", "🌦️"))
                .putString("label", o.optString("label", ""))
                .putString("hilo", o.optString("hilo", ""))
                .putString("rain", o.optString("rain", ""))
                .putFloat("lat", (float) o.optDouble("lat", 6.6018))
                .putFloat("lon", (float) o.optDouble("lon", 3.3515))
                .apply();
        } catch (Exception ignored) {}
        refreshAll(ctx);
    }

    static void refreshAll(Context ctx) {
        AppWidgetManager m = AppWidgetManager.getInstance(ctx);
        int[] ids = m.getAppWidgetIds(new ComponentName(ctx, WeatherWidgetProvider.class));
        for (int id : ids) updateOne(ctx, m, id);
    }

    static void updateOne(Context ctx, AppWidgetManager m, int id) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_naija);
        v.setTextViewText(R.id.widget_place, "📍 " + p.getString("place", "Naija Weather"));
        v.setTextViewText(R.id.widget_temp, p.getString("temp", "--°"));
        v.setTextViewText(R.id.widget_icon, p.getString("icon", "🌦️"));
        String rain = p.getString("rain", "");
        v.setTextViewText(R.id.widget_cond, p.getString("label", "Tap to open")
            + (rain.isEmpty() ? "" : " · " + rain));
        v.setTextViewText(R.id.widget_hilo, p.getString("hilo", ""));
        Intent open = new Intent(ctx, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        v.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(
            ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        m.updateAppWidget(id, v);
    }

    @Override public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) {
        for (int id : ids) updateOne(ctx, m, id);
        // Background refresh from Open-Meteo for the saved LGA.
        final Context app = ctx.getApplicationContext();
        new Thread(() -> {
            try {
                SharedPreferences p = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                String url = String.format(Locale.US,
                    "https://api.open-meteo.com/v1/forecast?latitude=%.4f&longitude=%.4f"
                    + "&current=temperature_2m,weather_code,is_day"
                    + "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max"
                    + "&timezone=Africa%%2FLagos&forecast_days=1",
                    p.getFloat("lat", 6.6018f), p.getFloat("lon", 3.3515f));
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(10000); c.setReadTimeout(10000);
                StringBuilder sb = new StringBuilder();
                try (BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream()))) {
                    String line; while ((line = r.readLine()) != null) sb.append(line);
                }
                JSONObject o = new JSONObject(sb.toString());
                JSONObject cur = o.getJSONObject("current");
                JSONObject day = o.getJSONObject("daily");
                int code = cur.optInt("weather_code", 0);
                boolean isDay = cur.optInt("is_day", 1) == 1;
                p.edit()
                    .putString("temp", Math.round(cur.optDouble("temperature_2m", 0)) + "°C")
                    .putString("icon", iconFor(code, isDay))
                    .putString("label", labelFor(code))
                    .putString("hilo", "H " + Math.round(day.getJSONArray("temperature_2m_max").optDouble(0))
                        + "° · L " + Math.round(day.getJSONArray("temperature_2m_min").optDouble(0)) + "°")
                    .putString("rain", "Rain " + day.getJSONArray("precipitation_probability_max").optInt(0) + "%")
                    .apply();
                refreshAll(app);
            } catch (Exception ignored) { /* keep last shown values */ }
        }).start();
    }

    static String iconFor(int code, boolean isDay) {
        if (code == 0) return isDay ? "☀️" : "🌙";
        if (code <= 2) return "🌤️";
        if (code == 3) return "☁️";
        if (code == 45 || code == 48) return "🌫️";
        if (code >= 51 && code <= 57) return "🌦️";
        if (code >= 61 && code <= 67) return "🌧️";
        if (code >= 71 && code <= 77) return "🌨️";
        if (code >= 80 && code <= 82) return "🌦️";
        if (code >= 95) return "⛈️";
        return "🌦️";
    }
    static String labelFor(int code) {
        if (code == 0) return "Clear sky";
        if (code <= 2) return "Partly cloudy";
        if (code == 3) return "Overcast";
        if (code == 45 || code == 48) return "Fog";
        if (code >= 51 && code <= 57) return "Drizzle";
        if (code >= 61 && code <= 67) return "Rain";
        if (code >= 71 && code <= 77) return "Snow";
        if (code >= 80 && code <= 82) return "Rain showers";
        if (code >= 95) return "Thunderstorm";
        return "Weather";
    }
}
