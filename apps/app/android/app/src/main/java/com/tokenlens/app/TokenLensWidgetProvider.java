package com.tokenlens.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Bundle;
import android.text.TextUtils;
import android.view.View;
import android.widget.RemoteViews;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.text.ParsePosition;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * 主屏幕小组件：从 SharedPreferences 读取由 {@link TokenLensWidgetPlugin} 写入的 JSON 载荷，
 * 渲染「全部账户余额 / 健康分 / 在线账户 / 账户或套餐余额行」。
 *
 * 载荷结构与 apps/app/src/mobileWidget.ts 中的 MobileWidgetPayload 保持一致：
 * { theme, currency, hideAmounts, totalBalance, healthScore, activeCount, totalCount, updatedAt,
 *   rows: [{ name, providerId, color, primary, secondary, progress, tone }] }
 */
public class TokenLensWidgetProvider extends AppWidgetProvider {
    /** SharedPreferences 文件名，插件与 Provider 共用。 */
    public static final String PREFS_NAME = "tokenlens_widget";
    /** 保存最近一次 JSON 载荷的键。 */
    public static final String KEY_PAYLOAD = "payload";

    private static final String THEME_LIGHT = "light";
    private static final String THEME_DARK = "dark";
    private static final String THEME_BRAND = "brand";

    private static final String TONE_OK = "ok";
    private static final String TONE_WARN = "warn";
    private static final String TONE_BAD = "bad";

    /** 4x3 起使用双行富样式行，4x2 使用单行紧凑行。 */
    private static final int RICH_MIN_HEIGHT_DP = 170;
    private static final int DEFAULT_MIN_HEIGHT_DP = 110;

    private static final Palette PALETTE_DARK = new Palette(
        R.drawable.widget_bg_dark,
        R.drawable.widget_mark_lime,
        0xFF17160F,
        R.drawable.widget_chip_dark,
        0xFFC7F24E,
        0xFFF4F1EA,
        0xFF9B9889,
        0xFF2B2A1F,
        0xFFC7F24E,
        0xFFC7F24E,
        0xFFF2B03D,
        0xFFF2685A
    );

    private static final Palette PALETTE_LIGHT = new Palette(
        R.drawable.widget_bg_light,
        R.drawable.widget_mark_ink,
        0xFFC7F24E,
        R.drawable.widget_chip_ink,
        0xFFC7F24E,
        0xFF17160F,
        0xFF77736A,
        0xFFE3DED1,
        0xFF5E7F00,
        0xFF5E7F00,
        0xFFB25E00,
        0xFFC23A2A
    );

    private static final Palette PALETTE_BRAND = new Palette(
        R.drawable.widget_bg_brand,
        R.drawable.widget_mark_ink,
        0xFFC7F24E,
        R.drawable.widget_chip_ink,
        0xFFC7F24E,
        0xFF17160F,
        0xFF3F4A1A,
        0xFFA9CF3C,
        0xFF17160F,
        0xFF2A3A00,
        0xFF7A4A00,
        0xFF8F1D12
    );

    private static final class Palette {
        final int bgRes;
        final int markRes;
        final int markText;
        final int chipBgRes;
        final int chipText;
        final int text;
        final int muted;
        final int divider;
        final int accent;
        final int ok;
        final int warn;
        final int bad;

        Palette(
            int bgRes,
            int markRes,
            int markText,
            int chipBgRes,
            int chipText,
            int text,
            int muted,
            int divider,
            int accent,
            int ok,
            int warn,
            int bad
        ) {
            this.bgRes = bgRes;
            this.markRes = markRes;
            this.markText = markText;
            this.chipBgRes = chipBgRes;
            this.chipText = chipText;
            this.text = text;
            this.muted = muted;
            this.divider = divider;
            this.accent = accent;
            this.ok = ok;
            this.warn = warn;
            this.bad = bad;
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        if (appWidgetIds == null) return;
        for (int appWidgetId : appWidgetIds) {
            updateWidget(context, appWidgetManager, appWidgetId);
        }
    }

    @Override
    public void onAppWidgetOptionsChanged(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId,
        Bundle newOptions
    ) {
        updateWidget(context, appWidgetManager, appWidgetId);
    }

    @Override
    public void onEnabled(Context context) {
        updateAllWidgets(context);
    }

    /**
     * 用预置中保存的最新载荷刷新全部已添加的小组件。
     *
     * @return 已刷新的小组件数量。
     */
    public static int updateAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, TokenLensWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(component);
        if (ids == null || ids.length == 0) return 0;
        for (int id : ids) {
            updateWidget(context, manager, id);
        }
        return ids.length;
    }

    private static void updateWidget(Context context, AppWidgetManager manager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_PAYLOAD, null);
        JSONObject payload = null;
        if (!TextUtils.isEmpty(raw)) {
            try {
                payload = new JSONObject(raw);
            } catch (JSONException ignored) {
                payload = null;
            }
        }

        String theme = payload != null ? payload.optString("theme", "") : "";
        boolean systemDark =
            (context.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
        Palette palette = paletteFor(theme, systemDark);

        Bundle options = manager.getAppWidgetOptions(appWidgetId);
        int minHeight = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0) : 0;
        if (minHeight <= 0) minHeight = DEFAULT_MIN_HEIGHT_DP;
        boolean rich = minHeight >= RICH_MIN_HEIGHT_DP;
        int maxRows = rich ? 4 : 3;

        RemoteViews views = buildRemoteViews(context, payload, palette, rich, maxRows);
        manager.updateAppWidget(appWidgetId, views);
    }

    private static Palette paletteFor(String theme, boolean systemDark) {
        if (THEME_LIGHT.equals(theme)) return PALETTE_LIGHT;
        if (THEME_DARK.equals(theme)) return PALETTE_DARK;
        if (THEME_BRAND.equals(theme)) return PALETTE_BRAND;
        // 未指定主题时跟随系统深浅色。
        return systemDark ? PALETTE_DARK : PALETTE_LIGHT;
    }

    private static RemoteViews buildRemoteViews(
        Context context,
        JSONObject payload,
        Palette palette,
        boolean rich,
        int maxRows
    ) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_tokenlens);

        views.setInt(R.id.widget_root, "setBackgroundResource", palette.bgRes);
        views.setInt(R.id.widget_brand_mark, "setBackgroundResource", palette.markRes);
        views.setTextColor(R.id.widget_brand_mark, palette.markText);
        views.setTextColor(R.id.widget_brand, palette.text);
        views.setTextColor(R.id.widget_brand_sub, palette.muted);
        views.setInt(R.id.widget_health, "setBackgroundResource", palette.chipBgRes);
        views.setTextColor(R.id.widget_health, palette.chipText);
        views.setTextColor(R.id.widget_total_label, palette.muted);
        views.setTextColor(R.id.widget_total, palette.text);
        views.setTextColor(R.id.widget_online, palette.muted);
        views.setTextColor(R.id.widget_updated, palette.muted);
        views.setInt(R.id.widget_divider, "setBackgroundColor", palette.divider);
        views.setTextColor(R.id.widget_empty_title, palette.text);
        views.setTextColor(R.id.widget_empty_hint, palette.muted);

        boolean hasData = payload != null;
        boolean hideAmounts = hasData && payload.optBoolean("hideAmounts", false);

        // 全部账户余额（CNY）
        String totalText;
        if (hideAmounts) {
            totalText = context.getString(R.string.widget_total_hidden);
        } else if (hasData && payload.has("totalBalance") && !payload.isNull("totalBalance")) {
            double total = payload.optDouble("totalBalance", Double.NaN);
            totalText = Double.isNaN(total) || Double.isInfinite(total)
                ? context.getString(R.string.widget_total_empty)
                : "¥ " + formatAmount(total);
        } else {
            totalText = context.getString(R.string.widget_total_empty);
        }
        views.setTextViewText(R.id.widget_total, totalText);

        // 健康分
        if (hasData && payload.has("healthScore") && !payload.isNull("healthScore")) {
            double rawHealth = payload.optDouble("healthScore", Double.NaN);
            if (!Double.isNaN(rawHealth) && !Double.isInfinite(rawHealth)) {
                int health = (int) Math.round(Math.max(0, Math.min(100, rawHealth)));
                views.setTextViewText(R.id.widget_health, context.getString(R.string.widget_health_chip, health));
            } else {
                views.setTextViewText(R.id.widget_health, context.getString(R.string.widget_health_empty));
            }
        } else {
            views.setTextViewText(R.id.widget_health, context.getString(R.string.widget_health_empty));
        }

        // 在线账户数 & 更新时间
        if (hasData) {
            int active = payload.optInt("activeCount", 0);
            int totalCount = payload.optInt("totalCount", 0);
            views.setTextViewText(R.id.widget_online, context.getString(R.string.widget_online, active, totalCount));
            String updated = formatUpdatedAt(payload.optString("updatedAt", ""));
            views.setTextViewText(R.id.widget_updated, context.getString(R.string.widget_updated, updated));
        } else {
            views.setTextViewText(R.id.widget_online, context.getString(R.string.widget_online_empty));
            views.setTextViewText(R.id.widget_updated, context.getString(R.string.widget_updated_empty));
        }

        // 账户 / 套餐行
        views.removeAllViews(R.id.widget_rows);
        int added = 0;
        JSONArray rows = hasData ? payload.optJSONArray("rows") : null;
        if (rows != null) {
            for (int i = 0; i < rows.length() && added < maxRows; i++) {
                JSONObject row = rows.optJSONObject(i);
                if (row == null) continue;
                views.addView(R.id.widget_rows, buildRow(context, row, palette, rich, hideAmounts));
                added++;
            }
        }
        if (added == 0) {
            views.setViewVisibility(R.id.widget_empty, View.VISIBLE);
            views.setViewVisibility(R.id.widget_rows, View.GONE);
        } else {
            views.setViewVisibility(R.id.widget_empty, View.GONE);
            views.setViewVisibility(R.id.widget_rows, View.VISIBLE);
        }

        // 点击整张卡片打开 MainActivity
        Intent launch = new Intent(context, MainActivity.class);
        launch.setAction(Intent.ACTION_MAIN);
        launch.addCategory(Intent.CATEGORY_LAUNCHER);
        launch.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP
        );
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context,
            0,
            launch,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);
        return views;
    }

    private static RemoteViews buildRow(
        Context context,
        JSONObject row,
        Palette palette,
        boolean rich,
        boolean hideAmounts
    ) {
        int layoutId = rich ? R.layout.widget_tokenlens_row : R.layout.widget_tokenlens_row_compact;
        RemoteViews views = new RemoteViews(context.getPackageName(), layoutId);

        String name = row.optString("name", "");
        if (TextUtils.isEmpty(name) || TextUtils.isEmpty(name.trim())) name = "—";
        views.setTextViewText(R.id.row_name, name);
        views.setTextColor(R.id.row_name, palette.text);

        String primary = row.optString("primary", "");
        if (TextUtils.isEmpty(primary) || TextUtils.isEmpty(primary.trim())) primary = "—";
        if (hideAmounts && looksLikeAmount(primary)) primary = "••••";
        views.setTextViewText(R.id.row_primary, primary);
        views.setTextColor(R.id.row_primary, palette.text);

        if (rich) {
            String secondary = row.optString("secondary", "");
            if (TextUtils.isEmpty(secondary) || TextUtils.isEmpty(secondary.trim())) {
                views.setViewVisibility(R.id.row_secondary, View.GONE);
            } else {
                views.setViewVisibility(R.id.row_secondary, View.VISIBLE);
                views.setTextViewText(R.id.row_secondary, secondary);
                views.setTextColor(R.id.row_secondary, palette.muted);
            }
        }

        boolean hasProgress = row.has("progress") && !row.isNull("progress");
        double rawProgress = hasProgress ? row.optDouble("progress", Double.NaN) : Double.NaN;
        if (Double.isNaN(rawProgress) || Double.isInfinite(rawProgress)) {
            hasProgress = false;
            rawProgress = 0;
        }
        int progress = hasProgress ? (int) Math.round(Math.max(0, Math.min(100, rawProgress))) : 0;

        String tone = row.optString("tone", "");
        if (!TONE_OK.equals(tone) && !TONE_WARN.equals(tone) && !TONE_BAD.equals(tone)) {
            if (hasProgress) {
                // 未传 tone 时按剩余百分比推断：50% 以上正常、20% 以上偏低、低于 20% 告急。
                tone = progress >= 50 ? TONE_OK : (progress >= 20 ? TONE_WARN : TONE_BAD);
            } else {
                tone = TONE_OK;
            }
        }

        int statusRes;
        int statusColor;
        int activeBarId;
        if (TONE_BAD.equals(tone)) {
            statusRes = R.string.widget_status_bad;
            statusColor = palette.bad;
            activeBarId = R.id.row_progress_bad;
        } else if (TONE_WARN.equals(tone)) {
            statusRes = R.string.widget_status_warn;
            statusColor = palette.warn;
            activeBarId = R.id.row_progress_warn;
        } else {
            statusRes = R.string.widget_status_ok;
            statusColor = palette.ok;
            activeBarId = R.id.row_progress_ok;
        }
        views.setTextViewText(R.id.row_status, context.getString(statusRes));
        views.setTextColor(R.id.row_status, statusColor);

        if (hasProgress) {
            views.setViewVisibility(R.id.row_progress_container, View.VISIBLE);
            int[] barIds = { R.id.row_progress_ok, R.id.row_progress_warn, R.id.row_progress_bad };
            for (int barId : barIds) {
                if (barId == activeBarId) {
                    views.setViewVisibility(barId, View.VISIBLE);
                    views.setProgressBar(barId, 100, progress, false);
                } else {
                    views.setViewVisibility(barId, View.GONE);
                }
            }
        } else {
            views.setViewVisibility(R.id.row_progress_container, View.GONE);
        }

        // 品牌色点：白色圆点 + colorFilter 上色
        views.setInt(R.id.row_dot, "setColorFilter", parseColor(row.optString("color", ""), palette.accent));
        return views;
    }

    private static boolean looksLikeAmount(String text) {
        if (TextUtils.isEmpty(text)) return false;
        String value = text.trim();
        if (value.contains("%") || value.contains("％")) return false;
        if (
            value.contains("¥") ||
            value.contains("￥") ||
            value.contains("$") ||
            value.contains("€") ||
            value.contains("£")
        ) {
            return true;
        }
        boolean hasDigit = false;
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            if (c >= '0' && c <= '9') {
                hasDigit = true;
            } else if (c != ',' && c != '.' && c != ' ' && c != '-' && c != '+' && c != 'K' && c != 'k' && c != 'M' && c != 'm') {
                return false;
            }
        }
        return hasDigit;
    }

    private static int parseColor(String input, int fallback) {
        if (input == null) return fallback;
        String value = input.trim();
        if (value.isEmpty()) return fallback;
        if (!value.startsWith("#")) value = "#" + value;
        try {
            if (value.length() == 4) {
                value =
                    "#" +
                    value.charAt(1) +
                    value.charAt(1) +
                    value.charAt(2) +
                    value.charAt(2) +
                    value.charAt(3) +
                    value.charAt(3);
            }
            return Color.parseColor(value);
        } catch (IllegalArgumentException ignored) {
            return fallback;
        }
    }

    private static String formatAmount(double value) {
        if (Double.isNaN(value) || Double.isInfinite(value)) return "--";
        DecimalFormat format = new DecimalFormat("#,##0.00", DecimalFormatSymbols.getInstance(Locale.CHINA));
        return format.format(value);
    }

    /**
     * 把 updatedAt（ISO 8601，带 Z / 时区偏移或本地时间）转换为本地 HH:mm。
     * 不使用 API 24+ 的 "XXX" 模式，minSdk 23 也能运行。
     */
    private static String formatUpdatedAt(String iso) {
        if (TextUtils.isEmpty(iso)) return "--";
        String value = iso.trim();
        if (value.isEmpty()) return "--";

        Date parsed = null;
        if (value.endsWith("Z") && value.length() > 1) {
            parsed = parseDate(value, true, "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", "yyyy-MM-dd'T'HH:mm:ss'Z'");
        }
        if (parsed == null) {
            parsed = parseDate(
                normalizeOffset(value),
                false,
                "yyyy-MM-dd'T'HH:mm:ss.SSSZ",
                "yyyy-MM-dd'T'HH:mm:ssZ",
                "yyyy-MM-dd'T'HH:mm:ss.SSS",
                "yyyy-MM-dd'T'HH:mm:ss",
                "yyyy-MM-dd'T'HH:mm",
                "yyyy-MM-dd HH:mm:ss",
                "yyyy-MM-dd HH:mm"
            );
        }
        if (parsed != null) {
            return new SimpleDateFormat("HH:mm", Locale.CHINA).format(parsed);
        }
        return value.length() <= 16 ? value : value.substring(0, 16);
    }

    private static String normalizeOffset(String value) {
        int plus = value.lastIndexOf('+');
        int minus = value.lastIndexOf('-');
        int index = Math.max(plus, minus);
        if (index > 10 && value.length() - index == 6 && value.charAt(index + 3) == ':') {
            return (
                value.substring(0, index) +
                value.charAt(index) +
                value.substring(index + 1, index + 3) +
                value.substring(index + 4)
            );
        }
        return value;
    }

    private static Date parseDate(String value, boolean utc, String... patterns) {
        for (String pattern : patterns) {
            try {
                SimpleDateFormat format = new SimpleDateFormat(pattern, Locale.US);
                format.setLenient(false);
                if (utc) format.setTimeZone(TimeZone.getTimeZone("UTC"));
                ParsePosition position = new ParsePosition(0);
                Date date = format.parse(value, position);
                if (date != null && position.getIndex() == value.length()) {
                    return date;
                }
            } catch (Exception ignored) {
                // 尝试下一个格式
            }
        }
        return null;
    }
}

