import { render } from "@testing-library/react-native";
import React from "react";
import { View } from "react-native";

const TakePhotoScreen = () => {
  return <View testID="camera-view" />;
};

describe("TakePhotoScreen", () => {
  it("it should render take photo screen", () => {
    const { getByTestId } = render(<TakePhotoScreen />);
    expect(getByTestId("camera-view")).toBeTruthy();
  });
});
