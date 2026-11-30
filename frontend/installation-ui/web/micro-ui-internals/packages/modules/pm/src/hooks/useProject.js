import {useQuery, useQueryClient} from "react-query";
import {ProjectService} from "../services/Project";

const formatProjects = (rawProjects) => {
  return rawProjects.map((rawProject) => {
    return {
      ...rawProject.project,
      status: rawProject.status,
    }
  })
}

const fetchProject = async (filter, limit, offset, sortBy, sortDir) => {
  const response = await ProjectService.fetchProjects(filter, limit, offset, sortBy, sortDir);
  return {
    projects: formatProjects(response?.Project),
    totalCount: response.totalCount,
  };
}

const useProject = (queryFilter = {}, limit = 10, offset = 0, sortBy = null, sortDir = "DESC") => {

  const {id, name, projectType, subProjectTypeId} = queryFilter;

  const filter = {
    Project: {}
  }

  // Partial, case-insensitive. A top-level field: Project.projectTypeId is an exact match.
  if (projectType) {
    filter.projectTypeContains = projectType;
  }

  if (id?.length) {
    filter.Project.id = id;
  }

  if (name) {
    filter.Project.name = name;
  }

  if (subProjectTypeId) {
    filter.Project.subProjectTypeId = subProjectTypeId;
  }

  const queryClient = useQueryClient();
  const {isLoading, isError, error, data} = useQuery(
    ["PROJECT", filter, limit, offset, sortBy, sortDir],
    () => fetchProject(filter, limit, offset, sortBy, sortDir)
  );

  return {
    isLoading, isError, error, data,
    revalidate: async () => {
      await queryClient.invalidateQueries(["PROJECT"]);
      return queryClient.getQueryData(["PROJECT", filter, limit, offset, sortBy, sortDir]);
    }
  }

}

export default useProject;