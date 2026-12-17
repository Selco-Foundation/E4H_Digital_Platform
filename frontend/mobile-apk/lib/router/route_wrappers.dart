import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../blocs/asset_type/asset_type.dart';
import '../blocs/inbox_type/inbox_type.dart';
import '../blocs/report_type/report_type.dart';
import '../blocs/selected_activity_facility/selected_activity_facility.dart';
import '../blocs/selected_amc_origin/selected_amc_origin.dart';
import '../blocs/selected_scheduled_visit/selected_scheduled_visit.dart';
import '../blocs/specification/specification.dart';

/// Parent of the logged-out screens (splash, login, forgot password, help).
@RoutePage()
class UnauthenticatedScreenWrapper extends StatelessWidget {
  const UnauthenticatedScreenWrapper({super.key});

  @override
  Widget build(BuildContext context) => const AutoRouter();
}

/// Parent of the logged-in screens: the blocs they share. Every screen draws
/// its own header, menu and bottom bar.
@RoutePage()
class AuthenticatedScreenWrapper extends StatelessWidget {
  const AuthenticatedScreenWrapper({super.key});

  @override
  Widget build(BuildContext context) => MultiBlocProvider(
    providers: [
      BlocProvider(create: (context) => AssetTypeBloc()),
      BlocProvider(create: (context) => SpecificationBloc()),
      BlocProvider(create: (context) => ReportTypeBloc()),
      BlocProvider(create: (context) => InboxTypeBloc()),
      BlocProvider(create: (context) => SelectedActivityFacilityBloc()),
      BlocProvider(create: (context) => SelectedScheduledVisitBloc()),
      BlocProvider(create: (context) => SelectedAmcOriginBloc()),
    ],
    child: const AutoRouter(),
  );
}
