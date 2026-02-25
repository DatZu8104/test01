import { Pin } from "@/api/keyplans";
import Logger from "@/api/Logger";
import { memo, useEffect, useMemo, useRef } from "react";
import { WebView } from "react-native-webview";
import { Box } from "../ui/box";
import { makeInjectHTML } from "./const";

const ConstructionMap = ({
  url,
  onPinPress,
  capturedImage,
  onNewPinPress,
  pins = [],
  pinType = "image",
  initialPin,
  selectedPinId,
}: {
  url?: string | undefined;
  onPinPress?: (index: number) => void;
  initScale?: number;
  capturedImage?: string;
  onNewPinPress?: (pin: Pin) => void;
  pins?: Pin[];
  pinType?: "task" | "image";
  initialPin?: Pin;
  selectedPinId?: number;
}) => {
  const webViewRef = useRef<WebView>(null);

  // Stable source: only url/capturedImage/pinType/initialPin change trigger full reload.
  // Pins are injected via updatePins() to avoid WebView reload and lag when pins change.
  const source = useMemo(
    () => ({
      html: makeInjectHTML(`
        url = "${url}";
        captureImage = "${capturedImage || ""}";
        pins = [];
        pinType = "${pinType}";
        onNewPinPress = ${onNewPinPress ? 1 : 0};
        initialPin = ${initialPin ? JSON.stringify(initialPin) : "undefined"};
        true;
      `),
    }),
    [url, capturedImage, pinType, onNewPinPress, initialPin],
  );

  useEffect(() => {
    if (selectedPinId === -1) {
      webViewRef.current?.injectJavaScript(`
      if (window.onBottomSheetClose) {
        window.onBottomSheetClose(${JSON.stringify(selectedPinId)});
      }
      true;
    `);
    }
  }, [selectedPinId]);

  // Inject pins after load and when pins change – avoids full WebView reload and lag
  useEffect(() => {
    const script = `if (window.updatePins) { window.updatePins(${JSON.stringify(pins)}); } true;`;
    webViewRef.current?.injectJavaScript(script);
  }, [pins]);

  const injectPinsOnLoad = () => {
    const script = `if (window.updatePins) { window.updatePins(${JSON.stringify(pins)}); } true;`;
    webViewRef.current?.injectJavaScript(script);
  };

  if (!url) {
    return <Box className="flex-1 bg-gray-300" />;
  }

  return (
    <WebView
      ref={webViewRef}
      originWhitelist={["*"]}
      startInLoadingState={true}
      style={{ flex: 1 }}
      key={url}
      cacheEnabled={true}
      incognito={__DEV__}
      javaScriptEnabled={true}
      domStorageEnabled={true}
      source={source}
      onLoadEnd={injectPinsOnLoad}
      cacheMode={"LOAD_CACHE_ELSE_NETWORK"}
      onMessage={(event) => {
        const { pressedPin, newPin, error } = JSON.parse(
          event.nativeEvent.data,
        );
        if (error) {
          return Logger.log(error);
        }
        if (newPin) {
          onNewPinPress?.(newPin);
        } else {
          onPinPress?.(pressedPin);
        }
      }}
    />
  );
};

export default memo(ConstructionMap);
