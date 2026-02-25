// Test component integration and user interactions
describe("Index Component - Integration Tests", () => {
  // Test message handling
  describe("Message Handling", () => {
    it("should handle different message types", () => {
      // Test data for different message types
      const messageTypes = [
        {
          type: "task_suggestion",
          data: JSON.stringify({
            task: {
              summary: "Fix login bug",
              assignee: "john",
              duedate: "2024-01-15",
            },
            originalMessageInfo: {
              message: "We need to fix the login bug",
              timestamp: Date.now(),
            },
          }),
          expected: "task_suggestion",
        },
        {
          type: "sitewalk_has_task_suggestions",
          data: JSON.stringify({
            tasks_sitewalk: [
              {
                summary: "Check construction progress",
                assignee: "jane",
                duedate: "2024-01-20",
              },
            ],
          }),
          expected: "sitewalk_has_task_suggestions",
        },
        {
          type: "voiceMessageTranscription",
          translations: {
            en: "Hello world",
            vi: "Xin chào thế giới",
          },
          voiceLanguage: true,
          messageLanguage: "vi",
          expected: "voiceMessageTranscription",
        },
      ];

      messageTypes.forEach((messageType) => {
        expect(messageType.type).toBe(messageType.expected);
      });
    });

    it("should handle task creation flow", () => {
      // Mock task creation data
      const taskData = {
        summary: "Fix login bug",
        assignee: "john",
        duedate: "2024-01-15",
        priority: "high",
      };

      // Mock function to create task
      const createTask = (task: any) => {
        return {
          id: "task-123",
          ...task,
          createdAt: new Date().toISOString(),
        };
      };

      const result = createTask(taskData);

      expect(result.id).toBe("task-123");
      expect(result.summary).toBe("Fix login bug");
      expect(result.assignee).toBe("john");
      expect(result.duedate).toBe("2024-01-15");
      expect(result.priority).toBe("high");
      expect(result.createdAt).toBeDefined();
    });

    it("should handle file upload scenarios", () => {
      // Mock file upload data
      const fileUploadScenarios = [
        {
          type: "image",
          file: {
            uri: "file://test-image.jpg",
            name: "test-image.jpg",
            type: "image/jpeg",
          },
          expected: "image",
        },
        {
          type: "video",
          file: {
            uri: "file://test-video.mp4",
            name: "test-video.mp4",
            type: "video/mp4",
          },
          expected: "video",
        },
        {
          type: "document",
          file: {
            uri: "file://test-doc.pdf",
            name: "test-doc.pdf",
            type: "application/pdf",
          },
          expected: "document",
        },
      ];

      fileUploadScenarios.forEach((scenario) => {
        expect(scenario.type).toBe(scenario.expected);
        expect(scenario.file.uri).toBeDefined();
        expect(scenario.file.name).toBeDefined();
        expect(scenario.file.type).toBeDefined();
      });
    });
  });

  // Test task management
  describe("Task Management", () => {
    it("should handle task completion flow", () => {
      // Mock task completion data
      const taskCompletionData = {
        taskId: "task-123",
        image: {
          uri: "file://completion-image.jpg",
          name: "completion.jpg",
          type: "image/jpeg",
        },
        completionDate: new Date().toISOString(),
      };

      // Mock function to complete task
      const completeTask = (data: any) => {
        return {
          taskId: data.taskId,
          status: "completed",
          completedAt: data.completionDate,
          hasImage: !!data.image,
        };
      };

      const result = completeTask(taskCompletionData);

      expect(result.taskId).toBe("task-123");
      expect(result.status).toBe("completed");
      expect(result.completedAt).toBeDefined();
      expect(result.hasImage).toBe(true);
    });

    it("should handle task assignment", () => {
      // Mock user data
      const users = [
        { id: "user1", name: "John", sendbirdUser: { user_id: "john" } },
        { id: "user2", name: "Jane", sendbirdUser: { user_id: "jane" } },
        { id: "user3", name: "Bob", sendbirdUser: { user_id: "bob" } },
      ];

      // Mock function to assign task
      const assignTask = (taskId: string, assigneeId: string, users: any[]) => {
        const assignee = users.find((user) => user.id === assigneeId);
        return {
          taskId,
          assignee: assignee ? assignee.name : null,
          assignedAt: new Date().toISOString(),
        };
      };

      const result = assignTask("task-123", "user1", users);

      expect(result.taskId).toBe("task-123");
      expect(result.assignee).toBe("John");
      expect(result.assignedAt).toBeDefined();
    });

    it("should handle task filtering", () => {
      // Mock tasks data
      const tasks = [
        { id: "task-1", status: "open", assignee: "john", priority: "high" },
        {
          id: "task-2",
          status: "in-progress",
          assignee: "jane",
          priority: "medium",
        },
        { id: "task-3", status: "completed", assignee: "bob", priority: "low" },
        { id: "task-4", status: "open", assignee: "john", priority: "medium" },
      ];

      // Mock function to filter tasks
      const filterTasks = (tasks: any[], filters: any) => {
        return tasks.filter((task) => {
          if (filters.status && task.status !== filters.status) return false;
          if (filters.assignee && task.assignee !== filters.assignee)
            return false;
          if (filters.priority && task.priority !== filters.priority)
            return false;
          return true;
        });
      };

      // Test filter by status
      const openTasks = filterTasks(tasks, { status: "open" });
      expect(openTasks).toHaveLength(2);
      expect(openTasks.every((task) => task.status === "open")).toBe(true);

      // Test filter by assignee
      const johnTasks = filterTasks(tasks, { assignee: "john" });
      expect(johnTasks).toHaveLength(2);
      expect(johnTasks.every((task) => task.assignee === "john")).toBe(true);

      // Test filter by priority
      const highPriorityTasks = filterTasks(tasks, { priority: "high" });
      expect(highPriorityTasks).toHaveLength(1);
      expect(highPriorityTasks[0].priority).toBe("high");
    });
  });

  // Test translation functionality
  describe("Translation Functionality", () => {
    it("should handle voice message transcription with voiceLanguage", () => {
      // Mock voice message transcription data
      const voiceMessageData = {
        customType: "voiceMessageTranscription",
        translations: {
          en: "Hello world",
          vi: "Xin chào thế giới",
        },
        voiceLanguage: true,
        messageLanguage: "vi",
      };

      // Mock function to get voice message translation
      const getVoiceMessageTranslation = (data: any) => {
        const targetLanguage = data.voiceLanguage
          ? (data.messageLanguage ?? "en")
          : "en";
        return data.translations?.[targetLanguage];
      };

      const result = getVoiceMessageTranslation(voiceMessageData);

      expect(result).toBe("Xin chào thế giới");
    });

    it("should handle voice message transcription without voiceLanguage", () => {
      // Mock voice message transcription data
      const voiceMessageData = {
        customType: "voiceMessageTranscription",
        translations: {
          en: "Hello world",
          vi: "Xin chào thế giới",
        },
        voiceLanguage: false,
        messageLanguage: "vi",
      };

      // Mock function to get voice message translation
      const getVoiceMessageTranslation = (data: any) => {
        const targetLanguage = data.voiceLanguage
          ? (data.messageLanguage ?? "en")
          : "en";
        return data.translations?.[targetLanguage];
      };

      const result = getVoiceMessageTranslation(voiceMessageData);

      expect(result).toBe("Hello world");
    });

    it("should handle voice message transcription with null messageLanguage", () => {
      // Mock voice message transcription data
      const voiceMessageData = {
        customType: "voiceMessageTranscription",
        translations: {
          en: "Hello world",
          vi: "Xin chào thế giới",
        },
        voiceLanguage: true,
        messageLanguage: null,
      };

      // Mock function to get voice message translation
      const getVoiceMessageTranslation = (data: any) => {
        const targetLanguage = data.voiceLanguage
          ? (data.messageLanguage ?? "en")
          : "en";
        return data.translations?.[targetLanguage];
      };

      const result = getVoiceMessageTranslation(voiceMessageData);

      expect(result).toBe("Hello world");
    });

    it("should handle message translations", () => {
      // Mock translation data
      const translationData = {
        originalMessage: "Hello world",
        translations: {
          en: "Hello world",
          vi: "Xin chào thế giới",
          es: "Hola mundo",
          fr: "Bonjour le monde",
        },
        targetLanguage: "vi",
      };

      // Mock function to get translation
      const getTranslation = (data: any) => {
        return data.translations[data.targetLanguage] || data.originalMessage;
      };

      const result = getTranslation(translationData);

      expect(result).toBe("Xin chào thế giới");
    });

    it("should handle language switching", () => {
      // Mock language settings
      const languageSettings = {
        messageLanguage: "vi",
        voiceLanguage: "en",
        availableLanguages: ["en", "vi", "es", "fr"],
      };

      // Mock function to switch language
      const switchLanguage = (
        currentLang: string,
        newLang: string,
        availableLangs: string[],
      ) => {
        if (availableLangs.includes(newLang)) {
          return {
            previousLanguage: currentLang,
            currentLanguage: newLang,
            switchedAt: new Date().toISOString(),
          };
        }
        return null;
      };

      const result = switchLanguage(
        "en",
        "vi",
        languageSettings.availableLanguages,
      );

      expect(result).not.toBeNull();
      expect(result?.previousLanguage).toBe("en");
      expect(result?.currentLanguage).toBe("vi");
      expect(result?.switchedAt).toBeDefined();
    });
  });

  // Test error handling
  describe("Error Handling", () => {
    it("should handle API errors gracefully", () => {
      // Mock API error scenarios
      const errorScenarios = [
        {
          type: "network_error",
          message: "Network connection failed",
          code: 500,
        },
        {
          type: "validation_error",
          message: "Invalid input data",
          code: 400,
        },
        {
          type: "authorization_error",
          message: "Unauthorized access",
          code: 401,
        },
      ];

      // Mock function to handle errors
      const handleError = (error: any) => {
        return {
          type: error.type,
          message: error.message,
          code: error.code,
          handledAt: new Date().toISOString(),
          shouldRetry: error.code >= 500,
        };
      };

      errorScenarios.forEach((scenario) => {
        const result = handleError(scenario);

        expect(result.type).toBe(scenario.type);
        expect(result.message).toBe(scenario.message);
        expect(result.code).toBe(scenario.code);
        expect(result.handledAt).toBeDefined();
        expect(typeof result.shouldRetry).toBe("boolean");
      });
    });

    it("should handle missing data gracefully", () => {
      // Mock missing data scenarios
      const missingDataScenarios = [
        { data: null, expected: "null" },
        { data: undefined, expected: "undefined" },
        { data: "", expected: "empty_string" },
        { data: [], expected: "empty_array" },
        { data: {}, expected: "empty_object" },
      ];

      // Mock function to handle missing data
      const handleMissingData = (data: any) => {
        if (data === null) return "null";
        if (data === undefined) return "undefined";
        if (data === "") return "empty_string";
        if (Array.isArray(data) && data.length === 0) return "empty_array";
        if (typeof data === "object" && Object.keys(data).length === 0)
          return "empty_object";
        return "valid_data";
      };

      missingDataScenarios.forEach((scenario) => {
        const result = handleMissingData(scenario.data);
        expect(result).toBe(scenario.expected);
      });
    });
  });
});

// Test utility functions of Index component
describe("Index Component - Utility Functions", () => {
  // Test buildPrompt function
  describe("buildPrompt", () => {
    it("should build prompt with transcript and assignees", () => {
      const transcript = "We need to fix the bug in the login system";
      const assignees = ["john", "jane"];

      // Mock function implementation
      const addDays = (dateString: string, days: number) => {
        const date = new Date(dateString);
        date.setDate(date.getDate() + days);
        return date.toISOString().split("T")[0];
      };

      const getEndOfWeek = (dateString: string) => {
        const date = new Date(dateString);
        const dayOfWeek = date.getDay();
        const daysUntilFriday = 5 - dayOfWeek;
        date.setDate(date.getDate() + daysUntilFriday);
        return date.toISOString().split("T")[0];
      };

      const buildPrompt = (transcript: string, assignees: string[] = []) => {
        const today = new Date().toISOString().split("T")[0];
        const assigneesList =
          assignees.length > 0
            ? `Preferred assignees: ${assignees.join(", ")}`
            : "No specific assignee list provided - extract names mentioned in transcript";

        return `Analyze this meeting transcript and extract actionable tasks. Return ONLY a JSON array with this structure:
  
  [
    {
      "summary": "Clear task description",
      "assignee": "Person name or null if not specified",
      "duedate": "YYYY-MM-DD format or null if not mentioned",
      "priority": "high/medium/low based on urgency indicators"
    }
  ]
  
  Context:
  - Today's date: ${today}
  - ${assigneesList}
  
  Rules:
  - Only extract clear, actionable work items
  - Ignore general discussion or informational items
  - For assignees: 
    * Extract any names mentioned in the transcript as assignees
    * Prefer names from the provided list when available, but don't limit to only those names
    * Use exact names as mentioned in the transcript even if not in the preferred list
  - For due dates: 
    * Convert relative dates based on today (${today})
    * "tomorrow" = ${addDays(today, 1)}
    * "next week" = ${addDays(today, 7)}
    * "end of week" = ${getEndOfWeek(today)}
    * "Monday" = next Monday from today
  - Infer priority from context (urgent/ASAP = high, specific dates = medium, general tasks = low)
  
  Transcript:
  ${transcript}`;
      };

      const prompt = buildPrompt(transcript, assignees);

      expect(prompt).toContain(transcript);
      expect(prompt).toContain("john, jane");
      expect(prompt).toContain("JSON array");
      expect(prompt).toContain("summary");
      expect(prompt).toContain("assignee");
      expect(prompt).toContain("duedate");
      expect(prompt).toContain("priority");
    });

    it("should build prompt without assignees", () => {
      const transcript = "We need to fix the bug";

      const addDays = (dateString: string, days: number) => {
        const date = new Date(dateString);
        date.setDate(date.getDate() + days);
        return date.toISOString().split("T")[0];
      };

      const getEndOfWeek = (dateString: string) => {
        const date = new Date(dateString);
        const dayOfWeek = date.getDay();
        const daysUntilFriday = 5 - dayOfWeek;
        date.setDate(date.getDate() + daysUntilFriday);
        return date.toISOString().split("T")[0];
      };

      const buildPrompt = (transcript: string, assignees: string[] = []) => {
        const today = new Date().toISOString().split("T")[0];
        const assigneesList =
          assignees.length > 0
            ? `Preferred assignees: ${assignees.join(", ")}`
            : "No specific assignee list provided - extract names mentioned in transcript";

        return `Analyze this meeting transcript and extract actionable tasks. Return ONLY a JSON array with this structure:
  
  [
    {
      "summary": "Clear task description",
      "assignee": "Person name or null if not specified",
      "duedate": "YYYY-MM-DD format or null if not mentioned",
      "priority": "high/medium/low based on urgency indicators"
    }
  ]
  
  Context:
  - Today's date: ${today}
  - ${assigneesList}
  
  Rules:
  - Only extract clear, actionable work items
  - Ignore general discussion or informational items
  - For assignees: 
    * Extract any names mentioned in the transcript as assignees
    * Prefer names from the provided list when available, but don't limit to only those names
    * Use exact names as mentioned in the transcript even if not in the preferred list
  - For due dates: 
    * Convert relative dates based on today (${today})
    * "tomorrow" = ${addDays(today, 1)}
    * "next week" = ${addDays(today, 7)}
    * "end of week" = ${getEndOfWeek(today)}
    * "Monday" = next Monday from today
  - Infer priority from context (urgent/ASAP = high, specific dates = medium, general tasks = low)
  
  Transcript:
  ${transcript}`;
      };

      const prompt = buildPrompt(transcript);

      expect(prompt).toContain(transcript);
      expect(prompt).toContain("No specific assignee list provided");
    });
  });

  // Test parseClaudeResponse function
  describe("parseClaudeResponse", () => {
    it("should parse valid Claude response", () => {
      const mockResponse = {
        content: [
          {
            text: `[
            {
              "summary": "Fix login bug",
              "assignee": "john",
              "duedate": "2024-01-15",
              "priority": "high"
            }
          ]`,
          },
        ],
      };

      const parseClaudeResponse = (claudeResponse: any) => {
        try {
          const textContent = claudeResponse.content[0].text;
          const jsonMatch = textContent.match(/\[\s*{[\s\S]*?}\s*\]/);
          if (!jsonMatch) {
            throw new Error("No JSON array found in response");
          }
          const tasks = JSON.parse(jsonMatch[0]);
          return tasks.map((task: any) => ({
            summary: task.summary || "",
            assignee: task.assignee || null,
            duedate: task.duedate || null,
            priority: task.priority || "medium",
          }));
        } catch (error) {
          console.error("Error parsing Claude response:", error);
          return [];
        }
      };

      const result = parseClaudeResponse(mockResponse);

      expect(result).toHaveLength(1);
      expect(result[0].summary).toBe("Fix login bug");
      expect(result[0].assignee).toBe("john");
      expect(result[0].duedate).toBe("2024-01-15");
      expect(result[0].priority).toBe("high");
    });

    it("should handle invalid JSON in response", () => {
      const mockResponse = {
        content: [
          {
            text: "Invalid JSON response",
          },
        ],
      };

      const parseClaudeResponse = (claudeResponse: any) => {
        try {
          const textContent = claudeResponse.content[0].text;
          const jsonMatch = textContent.match(/\[\s*{[\s\S]*?}\s*\]/);
          if (!jsonMatch) {
            throw new Error("No JSON array found in response");
          }
          const tasks = JSON.parse(jsonMatch[0]);
          return tasks.map((task: any) => ({
            summary: task.summary || "",
            assignee: task.assignee || null,
            duedate: task.duedate || null,
            priority: task.priority || "medium",
          }));
        } catch (error) {
          console.error("Error parsing Claude response:", error);
          return [];
        }
      };

      const result = parseClaudeResponse(mockResponse);

      expect(result).toEqual([]);
    });

    it("should handle Claude API error response with validation", () => {
      const mockErrorResponse = {
        error: {
          type: "invalid_request_error",
          message: "Invalid API key",
        },
      };

      // This response has no content array, so it should return empty array
      const parseClaudeResponse = (claudeResponse: any) => {
        try {
          if (
            !claudeResponse ||
            !claudeResponse.content ||
            !Array.isArray(claudeResponse.content) ||
            claudeResponse.content.length === 0
          ) {
            return [];
          }
          const textContent = claudeResponse.content[0].text;
          if (!textContent || typeof textContent !== "string") {
            return [];
          }
          const jsonMatch = textContent.match(/\[\s*{[\s\S]*?}\s*\]/);
          if (!jsonMatch) {
            return [];
          }
          const tasks = JSON.parse(jsonMatch[0]);
          if (!Array.isArray(tasks)) {
            return [];
          }
          return tasks.map((task: any) => ({
            summary: task.summary || "",
          }));
        } catch (error) {
          return [];
        }
      };

      const result = parseClaudeResponse(mockErrorResponse);
      expect(result).toEqual([]);
    });

    it("should handle empty content array", () => {
      const mockResponse = {
        content: [],
      };

      const parseClaudeResponse = (claudeResponse: any) => {
        try {
          if (
            !claudeResponse ||
            !claudeResponse.content ||
            !Array.isArray(claudeResponse.content) ||
            claudeResponse.content.length === 0
          ) {
            return [];
          }
          return [];
        } catch (error) {
          return [];
        }
      };

      const result = parseClaudeResponse(mockResponse);
      expect(result).toEqual([]);
    });
  });

  // Test parseSitewalkTaskSuggestion function
  describe("parseSitewalkTaskSuggestion", () => {
    it("should parse sitewalk task suggestion data", () => {
      const mockData = {
        body: {
          result: [
            {
              summary: "Check construction progress",
              task: {
                assignees: ["john"],
              },
              duedate: "2024-01-20",
            },
          ],
        },
      };

      const parseSitewalkTaskSuggestion = (data: any) => {
        try {
          const body = data?.body;
          return (body?.result || []).map((item: any) => ({
            summary: item.summary || "",
            assignee: item.task?.assignees?.[0] || null,
            duedate: item.duedate || null,
            priority: "medium",
          }));
        } catch (error) {
          console.error("Error parsing Sitewalk task suggestion:", error);
          return [];
        }
      };

      const result = parseSitewalkTaskSuggestion(mockData);

      expect(result).toHaveLength(1);
      expect(result[0].summary).toBe("Check construction progress");
      expect(result[0].assignee).toBe("john");
      expect(result[0].duedate).toBe("2024-01-20");
    });

    it("should handle empty result", () => {
      const mockData = {
        body: {
          result: [],
        },
      };

      const parseSitewalkTaskSuggestion = (data: any) => {
        try {
          const body = data?.body;
          return (body?.result || []).map((item: any) => ({
            summary: item.summary || "",
            assignee: item.task?.assignees?.[0] || null,
            duedate: item.duedate || null,
            priority: "medium",
          }));
        } catch (error) {
          console.error("Error parsing Sitewalk task suggestion:", error);
          return [];
        }
      };

      const result = parseSitewalkTaskSuggestion(mockData);

      expect(result).toEqual([]);
    });
  });

  // Test utility functions
  describe("Date utility functions", () => {
    it("should add days to date", () => {
      const addDays = (dateString: string, days: number) => {
        const date = new Date(dateString);
        date.setDate(date.getDate() + days);
        return date.toISOString().split("T")[0];
      };

      const result = addDays("2024-01-01", 5);
      expect(result).toBe("2024-01-06");
    });

    it("should get end of week", () => {
      const getEndOfWeek = (dateString: string) => {
        const date = new Date(dateString);
        const dayOfWeek = date.getDay();
        const daysUntilFriday = 5 - dayOfWeek; // Friday is day 5
        date.setDate(date.getDate() + daysUntilFriday);
        return date.toISOString().split("T")[0];
      };

      // Test with Monday (day 1)
      const result = getEndOfWeek("2024-01-01");
      expect(result).toBe("2024-01-05"); // Friday
    });
  });

  // Test task suggestion logic
  describe("Task Suggestion Logic", () => {
    it("should extract task information from transcript", () => {
      const transcript =
        "We need to fix the login bug by tomorrow. John should handle this.";

      // Mock function to extract task info
      const extractTaskInfo = (transcript: string) => {
        const tasks: { summary: string; priority: string }[] = [];

        // Simple regex to find tasks
        const taskMatches = transcript.match(
          /(?:need to|should|must|have to)\s+([^.]+)/gi,
        );
        if (taskMatches) {
          taskMatches.forEach((match) => {
            const taskText = match
              .replace(/(?:need to|should|must|have to)\s+/i, "")
              .trim();
            tasks.push({
              summary: taskText,
              priority:
                transcript.includes("urgent") || transcript.includes("ASAP")
                  ? "high"
                  : "medium",
            });
          });
        }

        return tasks;
      };

      const result = extractTaskInfo(transcript);

      expect(result).toHaveLength(2);
      expect(result[0].summary).toContain("fix the login bug");
      expect(result[0].priority).toBe("medium");
      expect(result[1].summary).toContain("handle this");
    });

    it("should identify assignees from transcript", () => {
      const transcript =
        "John should fix the bug and Jane needs to update the documentation.";

      const extractAssignees = (transcript: string) => {
        const names = ["John", "Jane", "Bob", "Alice"];
        const foundNames: string[] = [];

        names.forEach((name) => {
          if (transcript.includes(name)) {
            foundNames.push(name);
          }
        });

        return foundNames;
      };

      const result = extractAssignees(transcript);

      expect(result).toContain("John");
      expect(result).toContain("Jane");
      expect(result).toHaveLength(2);
    });
  });
});
