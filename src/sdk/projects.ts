import type {
  AddProjectMemberInput,
  AddProjectMemberOutput,
  CreateApiKeyInput,
  CreateApiKeyOutput,
  CreateProjectInput,
  CreateProjectOutput,
  CreateServiceAccountInput,
  CreateServiceAccountOutput,
  ProjectConsoleOutput,
  ProjectDetailInput,
  ProjectDetailOutput,
  SetProjectLifecycleInput,
  SetProjectLifecycleOutput,
  UpdateProjectInput,
  UpdateProjectMemberRoleInput,
  UpdateProjectMemberRoleOutput,
  UpdateProjectOutput,
  UpsertProjectAuthProviderInput,
  UpsertProjectAuthProviderOutput,
} from "../contracts.ts";
import type { JsonTransport } from "./client.ts";

export function createProjectsApi(transport: JsonTransport) {
  return {
    async addMember(input: AddProjectMemberInput): Promise<AddProjectMemberOutput> {
      const { projectId, ...body } = input;
      return transport.request<AddProjectMemberOutput>("projectsMembersAdd", {
        body,
        pathParams: { projectId },
      });
    },
    async console(input: { projectId: string }): Promise<ProjectConsoleOutput> {
      return transport.request<ProjectConsoleOutput>("projectsConsole", {
        pathParams: { projectId: input.projectId },
      });
    },
    async create(input: CreateProjectInput): Promise<CreateProjectOutput> {
      const { teamId, ...body } = input;
      return transport.request<CreateProjectOutput>("projectsCreate", {
        body,
        pathParams: { teamId },
      });
    },
    async createApiKey(input: CreateApiKeyInput): Promise<CreateApiKeyOutput> {
      const { projectId, ...body } = input;
      return transport.request<CreateApiKeyOutput>("projectsApiKeysCreate", {
        body,
        pathParams: { projectId },
      });
    },
    async createServiceAccount(input: CreateServiceAccountInput): Promise<CreateServiceAccountOutput> {
      const { projectId, ...body } = input;
      return transport.request<CreateServiceAccountOutput>("projectsServiceAccountsCreate", {
        body,
        pathParams: { projectId },
      });
    },
    async get(input: ProjectDetailInput): Promise<ProjectDetailOutput> {
      return transport.request<ProjectDetailOutput>("projectsGet", {
        pathParams: { projectId: input.projectId },
      });
    },
    async setLifecycle(input: SetProjectLifecycleInput): Promise<SetProjectLifecycleOutput> {
      const { projectId, ...body } = input;
      return transport.request<SetProjectLifecycleOutput>("projectsLifecycleSet", {
        body,
        pathParams: { projectId },
      });
    },
    async setMemberRole(input: UpdateProjectMemberRoleInput): Promise<UpdateProjectMemberRoleOutput> {
      const { projectId, userId, ...body } = input;
      return transport.request<UpdateProjectMemberRoleOutput>("projectsMembersSetRole", {
        body,
        pathParams: { projectId, userId },
      });
    },
    async update(input: UpdateProjectInput): Promise<UpdateProjectOutput> {
      const { projectId, ...body } = input;
      return transport.request<UpdateProjectOutput>("projectsUpdate", {
        body,
        pathParams: { projectId },
      });
    },
    async upsertAuthProvider(
      input: UpsertProjectAuthProviderInput,
    ): Promise<UpsertProjectAuthProviderOutput> {
      const { projectId, ...body } = input;
      return transport.request<UpsertProjectAuthProviderOutput>("projectsAuthProvidersUpsert", {
        body,
        pathParams: { projectId },
      });
    },
  };
}

export type ProjectsApi = ReturnType<typeof createProjectsApi>;