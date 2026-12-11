import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import 'core/router/app_router.dart';
import 'features/brand/app_brand.dart';

/// Root widget: `field_ui` theme and brand around the router. Localization
/// arrives in M5.
class App extends StatefulWidget {
  const App({super.key, this.router});

  /// For tests; the app creates its own router otherwise.
  final GoRouter? router;

  @override
  State<App> createState() => _AppState();
}

class _AppState extends State<App> {
  late final GoRouter _router = widget.router ?? createRouter();

  @override
  void dispose() {
    if (widget.router == null) _router.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'E4H Field Assist',
      debugShowCheckedModeBanner: false,
      theme: buildFieldTheme(),
      routerConfig: _router,
      builder:
          (context, child) => FieldBrandScope(
            brand: appBrand,
            child: child ?? const SizedBox(),
          ),
    );
  }
}
