export const PM_ROUTES = {
  pmRoot: "/employee/pm",
  projects: "/employee/pm/projects",
  createProject: "/employee/pm/project/create",
  /** Prefix of every page about one project: `${project}/$projectId/...`. */
  project: "/employee/pm/project",
  fieldPlans: "/employee/pm/field-plans",
  amcConfigurations: "/employee/pm/amc-configurations",
  facilities: "/employee/pm/facilities",
} as const;
