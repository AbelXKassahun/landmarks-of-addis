import 'package:addis_landmark/main.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('off Android it says where to look instead', (tester) async {
    debugDefaultTargetPlatformOverride = TargetPlatform.linux;
    await tester.pumpWidget(const AddisLandmark());
    expect(find.textContaining('runs on Android'), findsOneWidget);
    debugDefaultTargetPlatformOverride = null;
  });
}
