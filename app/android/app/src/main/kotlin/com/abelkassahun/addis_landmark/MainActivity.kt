package com.abelkassahun.addis_landmark

import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

// Flutter draws the screen; the map inside it is a native WebView (MapView.kt).
class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(engine: FlutterEngine) {
        super.configureFlutterEngine(engine)
        val maps = MapViews()
        engine.platformViewsController.registry.registerViewFactory("addis/map", maps)

        // Dart asks "back": the page closes whatever is open and answers true,
        // or answers false when the map is already at home.
        MethodChannel(engine.dartExecutor.binaryMessenger, "addis/map").setMethodCallHandler { call, result ->
            when (call.method) {
                "back" -> {
                    val web = maps.current
                    if (web == null) result.success(false)
                    else web.evaluateJavascript("!!(window.addis && window.addis.back())") { v -> result.success(v == "true") }
                }
                else -> result.notImplemented()
            }
        }
    }
}
