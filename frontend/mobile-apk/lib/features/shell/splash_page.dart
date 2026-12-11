import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/auth/authbloc.dart';
import '../../router/app_router.dart';
import '../i18n/shell_text.dart';
import '../i18n/ui_text.dart';
import 'post_login.dart';

/// First screen: plays the splash, then opens home (saved session) or login.
@RoutePage(name: 'FieldSplashRoute')
class FieldSplashPage extends StatefulWidget {
  const FieldSplashPage({super.key});

  @override
  State<FieldSplashPage> createState() => _FieldSplashPageState();
}

class _FieldSplashPageState extends State<FieldSplashPage> {
  bool _animDone = false;
  bool _left = false;

  void _maybeLeave() {
    if (_left || !_animDone || !mounted) return;
    final state = context.read<AuthBloc>().state;
    // Wait while the saved session is still being read.
    if (state.maybeWhen(loading: () => true, orElse: () => false)) return;
    _left = true;
    state.maybeWhen(
      authenticated: (_, __, user) => goHomeAfterLogin(context, user),
      orElse: () => context.router.replace(const FieldLoginRoute()),
    );
  }

  @override
  Widget build(BuildContext context) {
    return BlocListener<AuthBloc, AuthState>(
      listener: (_, __) => _maybeLeave(),
      child: FieldSplashScreen(
        poweredByLabel: context.ui(ShellText.poweredBy),
        onFinished: () {
          _animDone = true;
          _maybeLeave();
        },
      ),
    );
  }
}
