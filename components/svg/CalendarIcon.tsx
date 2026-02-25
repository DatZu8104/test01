import React from "react";
import Svg, { Path, Mask } from "react-native-svg";

type CalendarIconProps = {
  size?: number;
  color?: string;
};

const CalendarIcon = ({ size = 20, color = "#8C8C8C" }: CalendarIconProps) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path d="M6.66667 1.66748V5.00081V1.66748Z" fill={color} />
      <Path d="M13.3333 1.66748V5.00081V1.66748Z" fill={color} />
      <Path
        d="M15.8333 3.33415H4.16667C3.24619 3.33415 2.5 4.08034 2.5 5.00081V16.6675C2.5 17.588 3.24619 18.3341 4.16667 18.3341H15.8333C16.7538 18.3341 17.5 17.588 17.5 16.6675V5.00081C17.5 4.08034 16.7538 3.33415 15.8333 3.33415Z"
        fill={color}
      />
      <Path d="M2.5 8.33415H17.5H2.5Z" fill={color} />
      <Path
        d="M6.66667 1.66748V5.00081M13.3333 1.66748V5.00081M2.5 8.33415H17.5M4.16667 3.33415H15.8333C16.7538 3.33415 17.5 4.08034 17.5 5.00081V16.6675C17.5 17.588 16.7538 18.3341 15.8333 18.3341H4.16667C3.24619 18.3341 2.5 17.588 2.5 16.6675V5.00081C2.5 4.08034 3.24619 3.33415 4.16667 3.33415Z"
        stroke={color}
        strokeWidth="1.66667"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Mask id="path-3-inside-1_21766_4131" fill="white">
        <Path d="M2.5 8.58252C2.5 8.44445 2.61193 8.33252 2.75 8.33252H17.25C17.3881 8.33252 17.5 8.44445 17.5 8.58252V16.7075C17.5 17.605 16.7725 18.3325 15.875 18.3325H4.125C3.22754 18.3325 2.5 17.605 2.5 16.7075V8.58252Z" />
      </Mask>
      <Path
        d="M2.5 8.58252C2.5 8.44445 2.61193 8.33252 2.75 8.33252H17.25C17.3881 8.33252 17.5 8.44445 17.5 8.58252V16.7075C17.5 17.605 16.7725 18.3325 15.875 18.3325H4.125C3.22754 18.3325 2.5 17.605 2.5 16.7075V8.58252Z"
        fill="white"
        stroke={color}
        strokeWidth="1.25"
        mask="url(#path-3-inside-1_21766_4131)"
      />
    </Svg>
  );
};

export default CalendarIcon;
