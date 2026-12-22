import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

// Addis Landmark on the phone. The map is the same page as the website, shown in
// Android's own WebView (see android/.../MapView.kt). Flutter holds the screen,
// the system bars and the back button.

const ink = Color(0xFF060607);

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: ink,
    systemNavigationBarColor: ink,
    statusBarIconBrightness: Brightness.light,
    systemNavigationBarIconBrightness: Brightness.light,
  ));
  runApp(const AddisLandmark());
}

class AddisLandmark extends StatelessWidget {
  const AddisLandmark({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'Addis Landmark',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(brightness: Brightness.dark, scaffoldBackgroundColor: ink),
        home: const MapScreen(),
      );
}

class MapScreen extends StatelessWidget {
  const MapScreen({super.key});

  static const _map = MethodChannel('addis/map');

  // Back closes the open card, list or tour first. Only at home does it leave the app.
  Future<void> _back() async {
    final closed = await _map.invokeMethod<bool>('back') ?? false;
    if (!closed) await SystemNavigator.pop();
  }

  @override
  Widget build(BuildContext context) => PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) _back();
        },
        child: Scaffold(
          body: SafeArea(
            child: defaultTargetPlatform == TargetPlatform.android
                ? AndroidView(
                    viewType: 'addis/map',
                    gestureRecognizers: {Factory(() => EagerGestureRecognizer())},
                  )
                : const NotHere(),
          ),
        ),
      );
}

class NotHere extends StatelessWidget {
  const NotHere({super.key});

  @override
  Widget build(BuildContext context) => const Center(
        child: Text(
          'ADDIS LANDMARK\nThe app runs on Android.\nOn a computer, open the website.',
          textAlign: TextAlign.center,
          style: TextStyle(color: Color(0xFFF2F0EA), height: 1.8, letterSpacing: 2),
        ),
      );
}
