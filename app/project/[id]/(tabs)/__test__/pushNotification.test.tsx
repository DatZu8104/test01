/**
 * Push Notification Deep Link Tests
 *
 * Tests the notification deep link navigation logic:
 * - Chat notification → navigate to /channel/[id] (requires Sendbird ready)
 * - Task notification → navigate to /create-edit-todo
 * - Project invitation → navigate to /project/[id]/(tabs)
 */

describe("Push Notification Deep Link Logic", () => {
  // Mock functions
  const mockNavigate = jest.fn();
  const mockPush = jest.fn();
  const mockSetChat = jest.fn();
  const mockSetTask = jest.fn();
  const mockSetProject = jest.fn();
  const mockSetProjectInvitation = jest.fn();
  const mockRefetchProjects = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Simulates the notification handling logic from index.tsx
   * This is extracted from the useEffect in the component
   */
  const handleNotificationDeepLink = ({
    chatIdFromNotification,
    taskIdFromNotification,
    projectIdFromNotification,
    isSendbirdReady,
    projects,
  }: {
    chatIdFromNotification: string | null;
    taskIdFromNotification: string | null;
    projectIdFromNotification: string | null;
    isSendbirdReady: boolean;
    projects: { id: string; jiraProjectId: string }[];
  }) => {
    // Chat notification - requires Sendbird ready
    if (chatIdFromNotification && isSendbirdReady) {
      mockNavigate({
        pathname: "/channel/[id]",
        params: { id: chatIdFromNotification },
      });
      mockSetChat({ idFromNotiffication: null });
    }

    // Task notification - no special requirement
    if (taskIdFromNotification) {
      mockPush({
        pathname: "/create-edit-todo",
        params: { taskId: taskIdFromNotification },
      });
      mockSetTask({ idFromNotification: null });
    }

    // Project invitation notification - requires projects loaded
    if (projectIdFromNotification && projects.length > 0) {
      const targetProject = projects.find(
        (p) =>
          p.jiraProjectId === projectIdFromNotification ||
          p.id === projectIdFromNotification,
      );

      if (targetProject) {
        mockSetProject(targetProject);
        mockPush({
          pathname: "/project/[id]/(tabs)",
          params: { id: targetProject.id },
        });
        mockSetProjectInvitation({ projectIdFromNotification: null });
      } else {
        // Project not in cache - would refetch
        mockRefetchProjects();
      }
    }
  };

  describe("Chat Notification (Sendbird)", () => {
    it("should navigate to channel when Sendbird is ready", () => {
      handleNotificationDeepLink({
        chatIdFromNotification: "sendbird_group_channel_123",
        taskIdFromNotification: null,
        projectIdFromNotification: null,
        isSendbirdReady: true,
        projects: [],
      });

      expect(mockNavigate).toHaveBeenCalledWith({
        pathname: "/channel/[id]",
        params: { id: "sendbird_group_channel_123" },
      });
      expect(mockSetChat).toHaveBeenCalledWith({ idFromNotiffication: null });
    });

    it("should NOT navigate to channel when Sendbird is NOT ready", () => {
      handleNotificationDeepLink({
        chatIdFromNotification: "sendbird_group_channel_123",
        taskIdFromNotification: null,
        projectIdFromNotification: null,
        isSendbirdReady: false, // Not ready
        projects: [],
      });

      expect(mockNavigate).not.toHaveBeenCalled();
      expect(mockSetChat).not.toHaveBeenCalled();
    });

    it("should not navigate when chatIdFromNotification is null", () => {
      handleNotificationDeepLink({
        chatIdFromNotification: null,
        taskIdFromNotification: null,
        projectIdFromNotification: null,
        isSendbirdReady: true,
        projects: [],
      });

      expect(mockNavigate).not.toHaveBeenCalled();
    });
  });

  describe("Task Notification (create-edit-todo)", () => {
    it("should navigate to create-edit-todo when task notification received", () => {
      handleNotificationDeepLink({
        chatIdFromNotification: null,
        taskIdFromNotification: "TASK-12345",
        projectIdFromNotification: null,
        isSendbirdReady: false, // Doesn't matter for task
        projects: [],
      });

      expect(mockPush).toHaveBeenCalledWith({
        pathname: "/create-edit-todo",
        params: { taskId: "TASK-12345" },
      });
      expect(mockSetTask).toHaveBeenCalledWith({ idFromNotification: null });
    });

    it("should not navigate when taskIdFromNotification is null", () => {
      handleNotificationDeepLink({
        chatIdFromNotification: null,
        taskIdFromNotification: null,
        projectIdFromNotification: null,
        isSendbirdReady: true,
        projects: [],
      });

      expect(mockPush).not.toHaveBeenCalled();
      expect(mockSetTask).not.toHaveBeenCalled();
    });
  });

  describe("Project Invitation Notification", () => {
    const mockProjects = [
      { id: "project-1", jiraProjectId: "JIRA-100" },
      { id: "project-2", jiraProjectId: "JIRA-200" },
    ];

    it("should navigate to project when invitation matches by jiraProjectId", () => {
      handleNotificationDeepLink({
        chatIdFromNotification: null,
        taskIdFromNotification: null,
        projectIdFromNotification: "JIRA-200",
        isSendbirdReady: true,
        projects: mockProjects,
      });

      expect(mockSetProject).toHaveBeenCalledWith({
        id: "project-2",
        jiraProjectId: "JIRA-200",
      });
      expect(mockPush).toHaveBeenCalledWith({
        pathname: "/project/[id]/(tabs)",
        params: { id: "project-2" },
      });
      expect(mockSetProjectInvitation).toHaveBeenCalledWith({
        projectIdFromNotification: null,
      });
    });

    it("should navigate to project when invitation matches by id", () => {
      handleNotificationDeepLink({
        chatIdFromNotification: null,
        taskIdFromNotification: null,
        projectIdFromNotification: "project-1",
        isSendbirdReady: true,
        projects: mockProjects,
      });

      expect(mockSetProject).toHaveBeenCalledWith({
        id: "project-1",
        jiraProjectId: "JIRA-100",
      });
      expect(mockPush).toHaveBeenCalledWith({
        pathname: "/project/[id]/(tabs)",
        params: { id: "project-1" },
      });
    });

    it("should refetch projects when project not found in cache", () => {
      handleNotificationDeepLink({
        chatIdFromNotification: null,
        taskIdFromNotification: null,
        projectIdFromNotification: "JIRA-UNKNOWN",
        isSendbirdReady: true,
        projects: mockProjects,
      });

      expect(mockRefetchProjects).toHaveBeenCalled();
      expect(mockPush).not.toHaveBeenCalled();
    });

    it("should NOT navigate when projects array is empty", () => {
      handleNotificationDeepLink({
        chatIdFromNotification: null,
        taskIdFromNotification: null,
        projectIdFromNotification: "JIRA-200",
        isSendbirdReady: true,
        projects: [], // Empty
      });

      expect(mockSetProject).not.toHaveBeenCalled();
      expect(mockPush).not.toHaveBeenCalled();
    });
  });

  describe("Multiple Notifications (Edge Cases)", () => {
    it("should handle both chat and task notifications simultaneously", () => {
      handleNotificationDeepLink({
        chatIdFromNotification: "channel-123",
        taskIdFromNotification: "TASK-456",
        projectIdFromNotification: null,
        isSendbirdReady: true,
        projects: [],
      });

      // Both should be handled
      expect(mockNavigate).toHaveBeenCalledWith({
        pathname: "/channel/[id]",
        params: { id: "channel-123" },
      });
      expect(mockPush).toHaveBeenCalledWith({
        pathname: "/create-edit-todo",
        params: { taskId: "TASK-456" },
      });
    });

    it("should handle chat + task + project invitation simultaneously", () => {
      const mockProjects = [{ id: "p1", jiraProjectId: "JIRA-1" }];

      handleNotificationDeepLink({
        chatIdFromNotification: "channel-123",
        taskIdFromNotification: "TASK-456",
        projectIdFromNotification: "JIRA-1",
        isSendbirdReady: true,
        projects: mockProjects,
      });

      expect(mockNavigate).toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledTimes(2); // task + project
    });
  });

  describe("Cold Start Scenarios", () => {
    it("should wait for Sendbird before navigating to chat (cold start)", () => {
      // Simulate cold start: Sendbird not ready yet
      handleNotificationDeepLink({
        chatIdFromNotification: "channel-from-notification",
        taskIdFromNotification: null,
        projectIdFromNotification: null,
        isSendbirdReady: false,
        projects: [],
      });

      expect(mockNavigate).not.toHaveBeenCalled();

      // Later: Sendbird becomes ready
      handleNotificationDeepLink({
        chatIdFromNotification: "channel-from-notification",
        taskIdFromNotification: null,
        projectIdFromNotification: null,
        isSendbirdReady: true,
        projects: [],
      });

      expect(mockNavigate).toHaveBeenCalledWith({
        pathname: "/channel/[id]",
        params: { id: "channel-from-notification" },
      });
    });

    it("should navigate to task immediately (no dependency on Sendbird)", () => {
      // Task doesn't need Sendbird
      handleNotificationDeepLink({
        chatIdFromNotification: null,
        taskIdFromNotification: "TASK-COLD-START",
        projectIdFromNotification: null,
        isSendbirdReady: false, // Doesn't matter
        projects: [],
      });

      expect(mockPush).toHaveBeenCalledWith({
        pathname: "/create-edit-todo",
        params: { taskId: "TASK-COLD-START" },
      });
    });
  });
});
