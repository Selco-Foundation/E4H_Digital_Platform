import 'package:field_ui/field_ui.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/config/env.dart';
import '../../core/monitoring/crash_reporting.dart';
import '../../core/router/app_router.dart';

/// Temporary first screen until splash and login arrive in M5. Shows which
/// environment the build points at, so a wrong env file is easy to spot.
class StartPage extends StatelessWidget {
  const StartPage({super.key});

  @override
  Widget build(BuildContext context) {
    final missing = Env.missingRequired;
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'E4H Field Assist',
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              const SizedBox(height: 16),
              if (missing.isNotEmpty)
                Text(
                  'Missing env values: ${missing.join(', ')}.\n'
                  'Run with --dart-define-from-file=env/dev.json',
                  key: const Key('env-missing'),
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                )
              else ...[
                const _Row('Environment', Env.name),
                const _Row('Server', Env.baseUrl),
                const _Row('Tenant', Env.tenantId),
              ],
              _Row('Crash reporting', CrashReporting.enabled ? 'on' : 'off'),
              if (kDebugMode) ...[
                const SizedBox(height: 24),
                FieldButton.secondary(
                  label: 'Component catalogue',
                  onPressed: () => context.push(AppRoutes.catalogue),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row(this.label, this.value);

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Text('$label: $value'),
    );
  }
}
