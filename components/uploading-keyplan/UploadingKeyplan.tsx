import type { KeyplanInput } from "@/api/keyplans";
import { useCreateKeyplans } from "@/hooks/react-query/useCreateKeyplan";
import * as FileSystem from "expo-file-system";
import React, { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Box } from "../ui/box";
import type { PDFFile } from "./AddKeyPlansScreen";
import { AddKeyPlansScreen } from "./AddKeyPlansScreen";
import { WelcomeScreen } from "./WelcomeScreen";
import { keyplanUploadState } from "@/recoil/keyplanUploadState";
import { useRecoilState } from "recoil";
import type { AxiosError } from "axios";

type Stage = "welcome" | "addKeyPlans";

interface UploadingKeyplanProps {
  projectName: string;
  projectImage?: string;
  projectKey: string;
  projectId: string;
  onSkip?: () => void;
  onUploadSuccess?: () => void;
}

export const UploadingKeyplan = ({
  projectName,
  projectImage,
  projectKey,
  projectId,
  onSkip,
  onUploadSuccess,
}: UploadingKeyplanProps) => {
  const { t } = useTranslation("keyplanUpload");
  const createKeyplansMutation = useCreateKeyplans();
  const [currentStage, setCurrentStage] = useState<Stage>("welcome");
  const [files, setFiles] = useState<PDFFile[]>([]);
  const [isKeyplanUpload, setIsKeyplanUpload] =
    useRecoilState(keyplanUploadState);

  // Convert file to base64
  const convertFileToBase64 = useCallback(
    async (uri: string): Promise<string> => {
      try {
        const base64 = await FileSystem.readAsStringAsync(uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        return base64;
      } catch (error) {
        // Error will be logged by mutation error handler
        throw error;
      }
    },
    [],
  );

  // Convert file to KeyplanInput
  const convertFileToKeyplanInput = useCallback(
    async (file: PDFFile): Promise<KeyplanInput> => {
      const base64Content = await convertFileToBase64(file.uri);
      const fileExtension = file.name.split(".").pop() || "pdf";
      const uploadDate = new Date().toISOString();

      return {
        content: base64Content,
        filename: file.name,
        filesize: file.size.toString(),
        filetype: fileExtension,
        uploadDate,
        project: projectId,
        metadata: {
          filename: file.name,
          filesize: file.size.toString(),
          filetype: fileExtension,
          uploadDate,
        },
        resourceType: "keyplan",
      };
    },
    [convertFileToBase64, projectId],
  );

  const uploadKeyplans = useCallback(
    async (filesToUpload: PDFFile[]) => {
      const filesNeedUpload = filesToUpload.filter(
        (f) => f.status === "success",
      );

      if (filesNeedUpload.length === 0) {
        onUploadSuccess?.();
        return;
      }

      setIsKeyplanUpload(true);
      try {
        const keyplanInputs = await Promise.all(
          filesNeedUpload.map((file) => convertFileToKeyplanInput(file)),
        );
        const uploadPromises = keyplanInputs.map(
          async (keyplanInput) =>
            await createKeyplansMutation.mutateAsync([keyplanInput], {
              onSuccess: () => {
                // Loading state is cleared by the WebSocket handlers
                // (onKeyplanCreated / onKeyplanMultiPageWarning) once the
                // server finishes processing the PDF. Clearing it here would
                // hide the loading indicator before processing is complete.
              },
              onError: (error) => {
                // Reset waiting state on error
                setIsKeyplanUpload(false);

                const axiosError = error as AxiosError<{
                  message: string;
                }>;
                Alert.alert(
                  t("details.uploadFailed", {
                    defaultValue: "Upload failed",
                  }),
                  axiosError.response?.data?.message ||
                    t("details.genericUploadError", {
                      defaultValue:
                        "An error occurred while uploading. Please try again.",
                    }),
                  [
                    {
                      text: t("details.ok", { defaultValue: "OK" }),
                      style: "cancel",
                    },
                  ],
                );
              },
            }),
        );

        Promise.all(uploadPromises).then(() => {
          onUploadSuccess?.();
        });
      } catch {
        setFiles((prev) =>
          prev.map((f) =>
            filesNeedUpload.some((uf) => uf.id === f.id)
              ? { ...f, status: "error" }
              : f,
          ),
        );
      }
    },
    [convertFileToKeyplanInput, createKeyplansMutation, onUploadSuccess],
  );

  const handleFilesSelected = useCallback((selectedFiles: any[]) => {
    const newFiles: PDFFile[] = selectedFiles.map((file) => ({
      id: Math.random().toString(36).substring(7),
      name: file.name || file.uri.split("/").pop() || `file_${Date.now()}.pdf`,
      size: file.size || 0,
      uri: file.uri,
      status: file.uri ? "success" : "error",
    }));
    setFiles((prev) => [...prev, ...newFiles]);
  }, []);

  const handleRemoveFile = (id: string) => {
    setFiles(files.filter((f) => f.id !== id));
  };

  const handleRetryUpload = useCallback((id: string) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, status: "error" } : f)),
    );
  }, []);

  const handleNext = async () => {
    switch (currentStage) {
      case "welcome":
        setCurrentStage("addKeyPlans");
        break;
      case "addKeyPlans":
        await uploadKeyplans(files);
        break;
    }
  };

  const handleSkip = () => (onSkip ? onSkip() : handleNext());

  const getNextButtonText = () => {
    switch (currentStage) {
      case "welcome":
        return t("actions.addYourKeyPlans");
      case "addKeyPlans":
        return t("actions.finishUp");
      default:
        return t("actions.next");
    }
  };

  const displaySkipButton = currentStage === "welcome";
  return (
    <View style={{ height: 620 }}>
      {currentStage === "welcome" && (
        <WelcomeScreen
          projectName={projectName}
          projectImage={projectImage}
          projectKey={projectKey}
        />
      )}
      {currentStage === "addKeyPlans" && (
        <AddKeyPlansScreen
          files={files}
          onFilesSelected={handleFilesSelected}
          onRemoveFile={handleRemoveFile}
          onRetryUpload={handleRetryUpload}
        />
      )}
      <Box style={{ paddingHorizontal: 24 }}>
        <TouchableOpacity
          onPress={handleNext}
          style={styles.primaryButton}
          activeOpacity={0.8}
          disabled={isKeyplanUpload}
        >
          {isKeyplanUpload ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.primaryButtonText}>{getNextButtonText()}</Text>
          )}
        </TouchableOpacity>

        {displaySkipButton && (
          <TouchableOpacity
            onPress={handleSkip}
            activeOpacity={0.8}
            style={{ paddingVertical: 8 }}
          >
            <Text style={styles.skipText}>{t("actions.skip")}</Text>
          </TouchableOpacity>
        )}
      </Box>
    </View>
  );
};

const styles = StyleSheet.create({
  scrollView: {
    padding: 10,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 20,
    padding: 10,
  },
  footer: {
    paddingHorizontal: 24,
    padding: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "red",
  },
  primaryButton: {
    backgroundColor: "#1B3E72",
    borderRadius: 9999,
    paddingVertical: 12,
    marginBottom: 8,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 16,
    textAlign: "center",
  },
  skipText: {
    color: "#4B5563",
    fontWeight: "600",
    fontSize: 14,
    textAlign: "center",
  },
});
