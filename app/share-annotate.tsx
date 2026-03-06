import React, { useCallback } from "react";
import { SafeAreaView, StyleSheet } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";
import { useRecoilState } from "recoil";

import ImageAnnotation from "@/components/ImageAnnotation";
import { tailwindColors } from "@/constants/Colors";
import { tempAtom } from "@/recoil/tempState";

interface ShareAnnotationResult {
  requestId: string;
  status: "saved" | "cancelled";
  imageUri?: string;
  fileName?: string;
  mimeType?: string;
}

const getParamString = (value: string | string[] | undefined): string =>
  Array.isArray(value) ? value[0] || "" : value || "";

const ShareAnnotateScreen = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{
    requestId?: string | string[];
    imageUri?: string | string[];
  }>();
  const [, setTemp] = useRecoilState(tempAtom);

  const requestId = getParamString(params.requestId);
  const imageUri = getParamString(params.imageUri);

  const writeResultAndClose = useCallback(
    (result: ShareAnnotationResult) => {
      setTemp((prev) => ({
        ...prev,
        shareAnnotationResult: result,
      }));
      router.back();
    },
    [router, setTemp],
  );

  const handleClose = useCallback(() => {
    if (!requestId) {
      router.back();
      return;
    }

    writeResultAndClose({
      requestId,
      status: "cancelled",
    });
  }, [requestId, router, writeResultAndClose]);

  const handleSave = useCallback(
    (image: { uri?: string; fileName?: string }) => {
      if (!requestId || !image.uri) {
        router.back();
        return;
      }

      writeResultAndClose({
        requestId,
        status: "saved",
        imageUri: image.uri,
        fileName: image.fileName,
        mimeType: "image/png",
      });
    },
    [requestId, router, writeResultAndClose],
  );

  if (!imageUri) {
    return <SafeAreaView style={styles.screen} />;
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ImageAnnotation
        imageUri={imageUri}
        onClose={handleClose}
        onSave={handleSave}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: tailwindColors.background.dark,
  },
});

export default ShareAnnotateScreen;
