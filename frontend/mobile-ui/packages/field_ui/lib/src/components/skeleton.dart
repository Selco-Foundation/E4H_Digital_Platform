import 'package:flutter/widgets.dart';
import 'package:skeletonizer/skeletonizer.dart';

import '../foundation/colors.dart';

/// Shows [child] as a grey placeholder while [loading] is true.
///
/// Pass the real layout filled with sample data (for example three
/// `FieldInstallationCard`s with dummy text) so the placeholder has the same
/// shape as the content that replaces it.
class FieldSkeleton extends StatelessWidget {
  const FieldSkeleton({super.key, required this.loading, required this.child});

  final bool loading;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Skeletonizer(
      enabled: loading,
      effect: const ShimmerEffect(
        baseColor: FieldColors.neutral200,
        highlightColor: FieldColors.neutral100,
      ),
      child: child,
    );
  }
}
