import axios from "../axios";
import {
  getProjects,
  getProjectsPaginated,
  type GetProjectsPaginatedResult,
  type GetProjectsResult,
} from "../projects";

// Mock axios
jest.mock("../axios", () => ({
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  patch: jest.fn(),
  delete: jest.fn(),
}));

const mockAxiosGet = axios.get as jest.MockedFunction<typeof axios.get>;

describe("projects API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Suppress console logs during tests
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("getProjectsPaginated", () => {
    const mockProjectsResponse = {
      data: {
        projects: [
          {
            id: "project-1",
            jira_project_id: "JIRA-1",
            name: "Project 1",
            description: "Description 1",
            address: "Address 1",
            thumbnail_url: "https://example.com/thumb1.jpg",
            channel_ids: ["channel-1"],
            auto_invite_channels: ["channel-1"],
            project_key: "P1",
            created_by: "user-1",
            created_at: "2024-01-01T00:00:00Z",
          },
          {
            id: "project-2",
            jira_project_id: "JIRA-2",
            name: "Project 2",
            description: "Description 2",
            address: "Address 2",
            thumbnail_url: "https://example.com/thumb2.jpg",
            channel_ids: ["channel-2"],
            project_key: "P2",
            created_by: "user-1",
          },
        ],
        invitations: [],
        pagination: {
          total: 10,
          page: 1,
          size: 5,
          total_pages: 2,
        },
      },
    };

    it("should fetch paginated projects with default params", async () => {
      mockAxiosGet.mockResolvedValue(mockProjectsResponse);

      const result = await getProjectsPaginated();

      expect(mockAxiosGet).toHaveBeenCalledWith("/projects", {
        params: { page: 1, size: 5 },
      });
      expect(result).toHaveProperty("projects");
      expect(result).toHaveProperty("pagination");
      expect(result).toHaveProperty("hasMore");
    });

    it("should fetch paginated projects with custom page and size", async () => {
      mockAxiosGet.mockResolvedValue(mockProjectsResponse);

      const result = await getProjectsPaginated({ page: 2, size: 10 });

      expect(mockAxiosGet).toHaveBeenCalledWith("/projects", {
        params: { page: 2, size: 10 },
      });
      expect(result).toBeDefined();
    });

    it("should return correct project structure after mapping", async () => {
      mockAxiosGet.mockResolvedValue(mockProjectsResponse);

      const result: GetProjectsPaginatedResult = await getProjectsPaginated();

      expect(result.projects).toHaveLength(2);
      expect(result.projects[0]).toEqual({
        id: "project-1",
        jiraProjectId: "JIRA-1",
        name: "Project 1",
        thumbnailUrl: "https://example.com/thumb1.jpg",
        sendbirdChannelIds: ["channel-1"],
        autoInviteChannelIds: ["channel-1"],
        address: "Address 1",
        projectKey: "P1",
        createdBy: "user-1",
        createdAt: "2024-01-01T00:00:00Z",
        updatedBy: undefined,
        updatedAt: undefined,
        acknowledge: undefined,
        invitation_id: undefined,
        inviteUrl: undefined,
      });
    });

    it("should return hasMore=true when more pages available", async () => {
      mockAxiosGet.mockResolvedValue(mockProjectsResponse);

      const result = await getProjectsPaginated({ page: 1, size: 5 });

      expect(result.hasMore).toBe(true);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.total_pages).toBe(2);
    });

    it("should return hasMore=false when on last page", async () => {
      const lastPageResponse = {
        data: {
          ...mockProjectsResponse.data,
          pagination: {
            total: 10,
            page: 2,
            size: 5,
            total_pages: 2,
          },
        },
      };
      mockAxiosGet.mockResolvedValue(lastPageResponse);

      const result = await getProjectsPaginated({ page: 2, size: 5 });

      expect(result.hasMore).toBe(false);
    });

    it("should handle empty projects response", async () => {
      const emptyResponse = {
        data: {
          projects: [],
          invitations: [],
          pagination: {
            total: 0,
            page: 1,
            size: 5,
            total_pages: 0,
          },
        },
      };
      mockAxiosGet.mockResolvedValue(emptyResponse);

      const result = await getProjectsPaginated();

      expect(result.projects).toHaveLength(0);
      expect(result.hasMore).toBe(false);
    });

    it("should handle missing pagination in response", async () => {
      const noPaginationResponse = {
        data: {
          projects: mockProjectsResponse.data.projects,
          invitations: [],
        },
      };
      mockAxiosGet.mockResolvedValue(noPaginationResponse);

      const result = await getProjectsPaginated();

      // Should use default pagination based on projects length
      expect(result.pagination).toEqual({
        total: 2,
        page: 1,
        size: 5,
        total_pages: 1,
      });
    });

    it("should include invitations in response", async () => {
      const responseWithInvitations = {
        data: {
          ...mockProjectsResponse.data,
          invitations: [
            {
              id: "inv-1",
              project_id: "JIRA-1",
              name: "Project 1",
              status: "pending",
            },
          ],
        },
      };
      mockAxiosGet.mockResolvedValue(responseWithInvitations);

      const result = await getProjectsPaginated();

      expect(result.invitations).toHaveLength(1);
      expect(result.invitations[0]?.id).toBe("inv-1");
    });
  });

  describe("getProjects (non-paginated)", () => {
    const mockAllProjectsResponse = {
      data: {
        projects: [
          {
            id: "project-1",
            jira_project_id: "JIRA-1",
            name: "Project 1",
            address: "Address 1",
            thumbnail_url: "https://example.com/thumb1.jpg",
            channel_ids: ["channel-1"],
            project_key: "P1",
            created_by: "user-1",
          },
        ],
        invitations: [],
      },
    };

    it("should fetch all projects without pagination params", async () => {
      mockAxiosGet.mockResolvedValue(mockAllProjectsResponse);

      const result: GetProjectsResult = await getProjects();

      expect(mockAxiosGet).toHaveBeenCalledWith("/projects");
      expect(result).toHaveProperty("projects");
      expect(result).toHaveProperty("invitations");
    });

    it("should return mapped projects", async () => {
      mockAxiosGet.mockResolvedValue(mockAllProjectsResponse);

      const result = await getProjects();

      expect(result.projects).toHaveLength(1);
      expect(result.projects[0]?.id).toBe("project-1");
      expect(result.projects[0]?.jiraProjectId).toBe("JIRA-1");
    });
  });
});
