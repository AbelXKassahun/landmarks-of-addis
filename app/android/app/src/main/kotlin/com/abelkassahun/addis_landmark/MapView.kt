package com.abelkassahun.addis_landmark

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.view.View
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import io.flutter.plugin.common.StandardMessageCodec
import io.flutter.plugin.platform.PlatformView
import io.flutter.plugin.platform.PlatformViewFactory
import java.io.IOException

// The map page lives in the APK under assets/web (copied there by the syncWeb Gradle task).
// The WebView asks for https://addis.app/..., and we answer from those files.
// It is a real https address, so ES modules and fetch() work like on the website.
private const val HOST = "addis.app"
private const val HOME = "https://$HOST/index.html"

private val TYPES = mapOf(
    "html" to "text/html", "css" to "text/css", "js" to "text/javascript", "mjs" to "text/javascript",
    "json" to "application/json", "bin" to "application/octet-stream", "png" to "image/png",
    "jpg" to "image/jpeg", "svg" to "image/svg+xml", "woff2" to "font/woff2",
)

class MapViews : PlatformViewFactory(StandardMessageCodec.INSTANCE) {
    var current: WebView? = null

    override fun create(context: Context, viewId: Int, args: Any?): PlatformView {
        val view = MapView(context)
        current = view.web
        return object : PlatformView {
            override fun getView(): View = view.web
            override fun dispose() {
                if (current === view.web) current = null
                view.web.destroy()
            }
        }
    }
}

private class MapView(context: Context) {
    @SuppressLint("SetJavaScriptEnabled")
    val web = WebView(context).apply {
        setBackgroundColor(Color.parseColor("#060607"))
        overScrollMode = View.OVER_SCROLL_NEVER
        with(settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mediaPlaybackRequiresUserGesture = true
            // three.js and the fonts come from the web. Keep them once fetched, so the map
            // still opens offline after the first run.
            cacheMode = WebSettings.LOAD_CACHE_ELSE_NETWORK
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
        }
        webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, req: WebResourceRequest): WebResourceResponse? {
                val url = req.url
                if (url.host != HOST) return null // the CDN and fonts go to the network
                var path = url.path?.trimStart('/') ?: ""
                if (path.isEmpty()) path = "index.html"
                if (path.contains("..")) return notFound()
                val type = TYPES[path.substringAfterLast('.', "").lowercase()] ?: "application/octet-stream"
                return try {
                    WebResourceResponse(type, if (type.startsWith("text/") || type == "application/json") "utf-8" else null,
                        context.assets.open("web/$path"))
                } catch (e: IOException) {
                    notFound()
                }
            }

            // links that leave the map open in the phone's browser
            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                if (req.url.host == HOST) return false
                try {
                    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(req.url.toString())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (_: Exception) {}
                return true
            }
        }
        loadUrl(HOME)
    }

    private fun notFound() = WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), "".byteInputStream())
}
