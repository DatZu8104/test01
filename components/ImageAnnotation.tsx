import {
  Canvas,
  Group,
  Image,
  Path,
  RoundedRect,
  Skia,
  Text as SkiaText,
  SkPath,
  useCanvasRef,
  useFont,
  useImage,
} from "@shopify/react-native-skia";
import classNames from "classnames";
import { BlurView } from "expo-blur";
import * as FileSystem from "expo-file-system";
import {
  Circle,
  Redo2,
  Ruler,
  Shapes,
  Type as TypeIcon,
  Undo2,
  X,
} from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Keyboard,
  Platform,
  SafeAreaView,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { runOnJS } from "react-native-reanimated";
import CustomIcon from "./CustomIcon/CustomIcon";
import { Box } from "./ui/box";
import { HStack } from "./ui/hstack";
import { Text } from "./ui/text";
import { VStack } from "./ui/vstack";

import { useSafeAreaInsets } from "react-native-safe-area-context";

type Point = { x: number; y: number };

const STROKE_THIN = 3;
const STROKE_MEDIUM = 5;
const STROKE_THICK = 8;
const COLORS = ["#007aff", "#30BC65", "#F5761A", "#E63535", "#CB30E0"];

const TEXT_INPUT_HEIGHT = 50;
const TEXT_INPUT_WIDTH = 100;
const CIRCLE_INITIAL_SIZE = 50;
const SQUARE_INITIAL_SIZE = 50;
type DrawnPath = {
  points: Point[];
  strokeWidth: number;
  color: string;
};

type Shape = {
  type: "square" | "circle";
  x: number;
  y: number;
  width: number;
  height: number;
  id: string;
  size: number;
  color: string;
};

type Vector = {
  points: Point[]; //start and end points
  strokeWidth: number;
  color: string;
  id: string;
};

type VectorCDL = {
  center: Point;
  direction: number; //angle in radians
  length: number;
  color: string;
  id: string;
  strokeWidth: number;
  text?: string;
};

// conversion between vector types
const fastABToCDL = (
  ax: number,
  ay: number,
  bx: number,
  by: number,
): [startX: number, startY: number, direction: number, length: number] => {
  const dx = bx - ax;
  const dy = by - ay;
  return [
    (ax + bx) / 2,
    (ay + by) / 2,
    Math.atan2(dy, dx),
    Math.sqrt(dx * dx + dy * dy),
  ];
};

const fastCDLToAB = (
  centerX: number,
  centerY: number,
  direction: number,
  length: number,
): [ax: number, ay: number, bx: number, by: number] => {
  const dx = (Math.cos(direction) * length) / 2;
  const dy = (Math.sin(direction) * length) / 2;
  return [centerX - dx, centerY - dy, centerX + dx, centerY + dy];
};

type PlacedText = {
  x: number;
  y: number;
  text: string;
  id: string;
  backgroundColor?: string;
  isEditing: boolean;
};

type ImageAnnotationProps = {
  imageUri: string;
  onClose: () => void;
  onSave: (image: any) => void;
};

// Bezier curve smoothing
const smoothPointsToBezier = (points: Point[]): SkPath => {
  const path = Skia.Path.Make();
  if (points.length < 2) return path;

  path.moveTo(points[0].x, points[0].y);

  if (points.length === 2) {
    path.lineTo(points[1].x, points[1].y);
    return path;
  }

  for (let i = 1; i < points.length - 1; i++) {
    const current = points[i];
    const next = points[i + 1];

    // Calculate control points for quadratic bezier
    const controlX = current.x;
    const controlY = current.y;
    const endX = (current.x + next.x) / 2;
    const endY = (current.y + next.y) / 2;

    path.quadTo(controlX, controlY, endX, endY);
  }

  // Draw to the last point
  const lastPoint = points[points.length - 1];
  path.lineTo(lastPoint.x, lastPoint.y);

  return path;
};

//////////////////////////////////

// Point distance calculation
const getDistance = (p1: Point, p2: Point): number => {
  return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
};

const getAngle = (p1: Point, p2: Point): number => {
  const deltaX = p2.x - p1.x;
  const deltaY = p2.y - p1.y;
  return Math.atan2(deltaY, deltaX);
};

const dot = (a: number[], b: number[]) =>
  a.map((x, i) => a[i] * b[i]).reduce((m, n) => m + n);

const vecLength = (v: number[]) =>
  Math.sqrt(v.map((x) => Math.pow(x, 2)).reduce((m, n) => m + n));

///////////////////////////////////////////////

const useNonReactiveState = <T,>(
  initialState: T,
): [T, React.Dispatch<React.SetStateAction<T>>, React.MutableRefObject<T>] => {
  const [state, setState] = useState<T>(initialState);
  const stateRef = useRef<T>(initialState);
  stateRef.current = state;

  return [state, setState, stateRef];
};

const useSelectionState = <T,>(initialState: T) => {
  const [isSelected, setIsSelected] = useState(false);
  const [state, setState] = useState<T>(initialState);
  const stateRef = useRef<T>(initialState);

  useEffect(() => {
    if (isSelected && stateRef.current !== state) {
      setIsSelected(false);
    }
    stateRef.current = state;
  }, [state, isSelected]);

  return {
    isSelected,
    setIsSelected,
    state,
    setState,
    stateRef,
  };
};

const useTempTextInputState = () => {
  const [textInputPos, setTextInputPos, textInputPosRef] = useNonReactiveState<{
    x: number;
    y: number;
  }>({ x: 0, y: 0 });
  const [textInputValue, setTextInputValue] = useState("");
  const [isTextInputVisible, setIsTextInputVisible] = useState(false);

  return {
    textInputPos,
    textInputValue,
    isTextInputVisible,
    setTextInputPos,
    setTextInputValue,
    setIsTextInputVisible,
    textInputPosRef,
  };
};

const renderStrokeIcon = (strokeWidth: number) => {
  switch (strokeWidth) {
    case STROKE_THIN:
      return <CustomIcon name="stroke-thin" size={18} color="white" />;
    case STROKE_MEDIUM:
      return <CustomIcon name="stroke-medium" size={18} color="white" />;
    case STROKE_THICK:
      return <CustomIcon name="stroke-thick" size={18} color="white" />;
    default:
      return <CustomIcon name="stroke-medium" size={18} color="white" />;
  }
};

const ImageAnnotation: React.FC<ImageAnnotationProps> = ({
  imageUri,
  onClose,
  onSave,
}) => {
  const image = useImage(imageUri);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [isLayouted, setIsLayouted] = useState(false); // Flag to check if the view is layouted to measure the view size
  const containerRef = useRef({ width: 0, height: 0 });

  // Selection states
  const strokeState = useSelectionState<number>(STROKE_MEDIUM);
  const colorState = useSelectionState<string>(COLORS[0]);
  const shapeState = useSelectionState<string>("circle");

  const [paths, setPaths, pathRef] = useNonReactiveState<DrawnPath[]>([]);
  const currentPoints = useRef<Point[]>([]);
  const ref = useCanvasRef();
  const font = useFont(require("../assets/fonts/Geist-Medium.ttf"), 24);

  // Scale state
  const scale = useRef(1);
  const lastScale = useRef(1);
  // Translate state
  const translate = useRef({ x: 0, y: 0 });
  const lastTranslate = useRef({ x: 0, y: 0 });

  const fingerCount = useRef(0);

  const [, forceUpdate] = useState(0);
  const inputRefs = useRef<Record<string, TextInput | null>>({});

  const [shapes, setShapes, shapesRef] = useNonReactiveState<Shape[]>([]);

  const [vectors, setVectors, vectorsRef] = useNonReactiveState<VectorCDL[]>(
    [],
  );
  // --- Placed Texts state ---
  const [placedTexts, setPlacedTexts, placedTextsRef] = useNonReactiveState<
    PlacedText[]
  >([]);

  // History stacks for undo/redo
  type Snapshot = {
    paths: DrawnPath[];
    shapes: Shape[];
    vectors: VectorCDL[];
    placedTexts: PlacedText[];
  };
  const [undoStack, setUndoStack] = useState<Snapshot[]>([]);
  const [redoStack, setRedoStack] = useState<Snapshot[]>([]);

  const takeSnapshot = useCallback(
    (): Snapshot => ({
      paths: [...pathRef.current],
      shapes: [...shapesRef.current],
      vectors: [...vectorsRef.current],
      placedTexts: [...placedTextsRef.current],
    }),
    [],
  );

  const pushUndo = useCallback(() => {
    const snap = takeSnapshot();
    setUndoStack((s) => [...s, snap]);
    setRedoStack([]);
  }, [takeSnapshot]);

  // Defer snapshotting until action completes
  const actionSnapshotRef = useRef<Snapshot | null>(null);
  const beginAction = useCallback(() => {
    if (!actionSnapshotRef.current) {
      actionSnapshotRef.current = takeSnapshot();
    }
  }, [takeSnapshot]);
  const commitActionSnapshot = useCallback(() => {
    if (actionSnapshotRef.current) {
      const stored = actionSnapshotRef.current;
      setUndoStack((s) => [...s, stored]);
      setRedoStack([]);
      actionSnapshotRef.current = null;
    }
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      const last = next.pop()!;
      setRedoStack((r) => [...r, takeSnapshot()]);
      setPaths(last.paths);
      pathRef.current = last.paths;
      setShapes(last.shapes);
      shapesRef.current = last.shapes;
      setVectors(last.vectors);
      vectorsRef.current = last.vectors;
      setPlacedTexts(last.placedTexts);
      placedTextsRef.current = last.placedTexts;
      return next;
    });
  }, [takeSnapshot, setPaths, setShapes, setVectors, setPlacedTexts]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      const last = next.pop()!;
      setUndoStack((u) => [...u, takeSnapshot()]);
      setPaths(last.paths);
      pathRef.current = last.paths;
      setShapes(last.shapes);
      shapesRef.current = last.shapes;
      setVectors(last.vectors);
      vectorsRef.current = last.vectors;
      setPlacedTexts(last.placedTexts);
      placedTextsRef.current = last.placedTexts;
      return next;
    });
  }, [takeSnapshot, setPaths, setShapes, setVectors, setPlacedTexts]);

  const textInputDragActive = useRef(false);
  const textInputDragOffset = useRef({ x: 0, y: 0 });
  const gestureMode = useRef<
    "draw" | "text-drag" | { type: "placed-text-drag"; id: string } | null
  >(null);
  const {
    textInputPos,
    textInputValue,
    isTextInputVisible,
    setTextInputPos,
    setTextInputValue,
    setIsTextInputVisible,
    textInputPosRef,
  } = useTempTextInputState();

  // Vector text input state
  const [vectorTextInputPos, setVectorTextInputPos, vectorTextInputPosRef] =
    useNonReactiveState<{
      x: number;
      y: number;
    }>({ x: 0, y: 0 });
  const [vectorTextInputValue, setVectorTextInputValue] = useState("");
  const [isVectorTextInputVisible, setIsVectorTextInputVisible] =
    useState(false);
  const [selectedVectorForText, setSelectedVectorForText] = useState<
    string | null
  >(null);
  const [pendingVectorForTextId, setPendingVectorForTextId] = useState<
    string | null
  >(null);

  const [selectedCircleId, setSelectedCircleId] = useState<string | null>(null);
  const [isDraggingCircle, setIsDraggingCircle] = useState(false);
  const [isResizingCircle, setIsResizingCircle] = useState(false);
  const circleDragStart = useRef<Point | null>(null);
  const circleOriginalPos = useRef<{
    x: number;
    y: number;
    size: number;
  } | null>(null);

  // Square interaction state
  const [selectedSquareId, setSelectedSquareId] = useState<string | null>(null);
  const [isDraggingSquare, setIsDraggingSquare] = useState(false);
  const [isResizingSquare, setIsResizingSquare] = useState(false);
  const squareDragStart = useRef<Point | null>(null);
  const squareOriginalPos = useRef<{
    x: number;
    y: number;
    size: number;
  } | null>(null);

  //vector interaction state
  const [selectedVectorId, setSelectedVectorId] = useState<string | null>(null);
  const [isDraggingVector, setIsDraggingVector] = useState(false);
  const [isMovingVectorStart, setIsMovingVectorStart] = useState(false);
  const [isMovingVectorEnd, setIsMovingVectorEnd] = useState(false);
  const vectorDragStart = useRef<Point | null>(null);
  const vectorOriginalPos = useRef<{
    x: number;
    y: number;
  } | null>(null);

  // Renders a shape object using Skia's Circle or Rect
  function renderShape(shape: Shape, key?: string | number) {
    return shapes.map((shape, idx) => {
      if (shape.type === "circle") {
        const path = Skia.Path.Make();
        path.addCircle(shape.x, shape.y, shape.size / 2);
        return (
          <Path
            key={shape.id || idx}
            path={path}
            color={shape.color}
            style="stroke"
            strokeWidth={3}
          />
        );
      }

      const path = Skia.Path.Make();
      const halfSize = shape.size / 2;
      path.moveTo(shape.x - halfSize, shape.y - halfSize);
      path.lineTo(shape.x + halfSize, shape.y - halfSize);
      path.lineTo(shape.x + halfSize, shape.y + halfSize);
      path.lineTo(shape.x - halfSize, shape.y + halfSize);
      path.close();
      return (
        <Path
          key={shape.id || idx}
          path={path}
          color={shape.color}
          style="stroke"
          strokeWidth={3}
        />
      );
    });
  }

  function renderVector(vector: VectorCDL) {
    const path = Skia.Path.Make();
    const vectorAB = fastCDLToAB(
      vector.center.x,
      vector.center.y,
      vector.direction,
      vector.length,
    );
    path.moveTo(vectorAB[0], vectorAB[1]);
    path.lineTo(vectorAB[2], vectorAB[3]);

    // Create circles for the start and end points
    const startCircle = Skia.Path.Make();
    startCircle.addCircle(vectorAB[0], vectorAB[1], 8);

    const endCircle = Skia.Path.Make();
    endCircle.addCircle(vectorAB[2], vectorAB[3], 8);

    const text = vector.text || "";
    const textWidth = font ? font.getTextWidth(text) : text.length * 14;
    const paddingX = 10;
    const rectWidth = Math.max(20, textWidth + paddingX * 2);
    const rectHeight = 50; // match basic text component height
    const textYOffset = 10; // baseline visual center

    return (
      <>
        <Path
          key={`${vector.id}_line`}
          path={path}
          color={vector.color}
          strokeWidth={vector.strokeWidth}
          style="stroke"
        />
        <Path
          key={`${vector.id}_start`}
          path={startCircle}
          color={vector.color}
          style="fill"
        />
        <Path
          key={`${vector.id}_end`}
          path={endCircle}
          color={vector.color}
          style="fill"
        />
        {text !== "" && (
          <Group
            key={`${vector.id}_text_group`}
            transform={[
              { translateX: vector.center.x },
              { translateY: vector.center.y },
              { rotate: vector.direction },
            ]}
          >
            <RoundedRect
              x={-rectWidth / 2}
              y={-rectHeight / 2}
              width={rectWidth}
              height={rectHeight}
              r={10}
              color="#ffffff"
            />
            <SkiaText
              x={-textWidth / 2}
              y={textYOffset}
              text={text}
              color={vector.color}
              font={font ?? null}
            />
          </Group>
        )}
      </>
    );
  }

  // For each placed text, keep a ref for its drag offset and position
  const placedTextRefs = useRef<
    Record<
      string,
      {
        dragOffset: { x: number; y: number };
        originalPos?: { x: number; y: number };
      }
    >
  >({});

  // State to control when SkiaText should be rendered (only during save)
  const [isSaving, setIsSaving] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  useEffect(() => {
    if (isLayouted) {
      setWidth(containerRef.current.width);
      setHeight(containerRef.current.height);
      // Center the text input on layout
      setTextInputPos({
        x: containerRef.current.width / 2 - TEXT_INPUT_WIDTH / 2,
        y: containerRef.current.height / 2 - TEXT_INPUT_HEIGHT / 2,
      });
    }
  }, [isLayouted]);

  // --- Drawing handlers ---
  const handleBegin = useCallback(
    ({ x, y }: { x: number; y: number }) => {
      beginAction();
      // Only allow drawing if exactly one pointer is down and not dragging textinput
      if (fingerCount.current !== 1) return;
      if (
        gestureMode.current === "text-drag" ||
        (gestureMode.current &&
          typeof gestureMode.current === "object" &&
          gestureMode.current.type === "placed-text-drag")
      )
        return;
      gestureMode.current = "draw";
      currentPoints.current = [{ x, y }];
      strokeState.setIsSelected(false);
      colorState.setIsSelected(false);
      setPaths((prev) => [
        ...prev,
        {
          points: [{ x, y }],
          strokeWidth: strokeState.stateRef.current,
          color: colorState.stateRef.current,
        },
      ]);
      pathRef.current = [
        ...paths,
        {
          points: [{ x, y }],
          strokeWidth: strokeState.stateRef.current,
          color: colorState.stateRef.current,
        },
      ];
    },
    [strokeState, colorState, paths],
  );

  const handleUpdate = useCallback(
    ({ x, y }: { x: number; y: number }) => {
      // Only allow drawing if exactly one pointer is down and not dragging textinput
      if (fingerCount.current !== 1) return;
      if (
        gestureMode.current === "text-drag" ||
        (gestureMode.current &&
          typeof gestureMode.current === "object" &&
          gestureMode.current.type === "placed-text-drag")
      )
        return;
      if (currentPoints.current.length === 0) return;
      currentPoints.current.push({ x, y });

      if (pathRef.current.length > 0) {
        const updatedPaths = [...pathRef.current];
        updatedPaths[updatedPaths.length - 1] = {
          points: [...currentPoints.current],
          strokeWidth: strokeState.stateRef.current,
          color: colorState.stateRef.current,
        };
        setPaths(updatedPaths);
        pathRef.current = updatedPaths;
      }
    },
    [strokeState, colorState],
  );

  const handleEnd = useCallback(() => {
    if (gestureMode.current === "draw") {
      currentPoints.current = [];
      gestureMode.current = null;
    }
    if (gestureMode.current === "text-drag") {
      textInputDragActive.current = false;
      gestureMode.current = null;
    }
    if (
      gestureMode.current &&
      typeof gestureMode.current === "object" &&
      gestureMode.current.type === "placed-text-drag"
    ) {
      gestureMode.current = null;
    }
  }, []);

  const isPointInTextInput = (x: number, y: number) => {
    const left = textInputPosRef.current.x;
    const top = textInputPosRef.current.y;
    const right = left + TEXT_INPUT_WIDTH;
    const bottom = top + TEXT_INPUT_HEIGHT;
    return x >= left && x <= right && y >= top && y <= bottom;
  };

  const isPointInPlacedTextInput = (pt: PlacedText, x: number, y: number) => {
    const approxWidth = Math.max(100, (pt.text?.length ?? 0) * 14 + 20);
    const halfW = approxWidth / 2;
    const halfH = TEXT_INPUT_HEIGHT / 2;
    const left = pt.x - halfW;
    const right = pt.x + halfW;
    const top = pt.y - halfH;
    const bottom = pt.y + halfH;
    return x >= left && x <= right && y >= top && y <= bottom;
  };

  const isPointInCircle = (circle: Shape, x: number, y: number) => {
    const dx = x - circle.x;
    const dy = y - circle.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    return distance <= circle.size / 2;
  };

  const isPointOnCircleBorder = (circle: Shape, x: number, y: number) => {
    const dx = x - circle.x;
    const dy = y - circle.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const borderThickness = 10;
    return Math.abs(distance - circle.size / 2) <= borderThickness;
  };

  const addCircle = useCallback(
    (x: number, y: number) => {
      beginAction();
      const newCircle: Shape = {
        type: "circle",
        x,
        y,
        width: CIRCLE_INITIAL_SIZE,
        height: CIRCLE_INITIAL_SIZE,
        id: Math.random().toString(36).slice(2) + Date.now(),
        size: CIRCLE_INITIAL_SIZE,
        color: colorState.state,
      };
      setShapes((prev) => [...prev, newCircle]);
    },
    [colorState.state],
  );

  const isPointInSquare = (square: Shape, x: number, y: number) => {
    const halfSize = square.size / 2;
    return (
      x >= square.x - halfSize &&
      x <= square.x + halfSize &&
      y >= square.y - halfSize &&
      y <= square.y + halfSize
    );
  };

  const isPointOnSquareBorder = (square: Shape, x: number, y: number) => {
    const halfSize = square.size / 2;
    const borderThickness = 10;

    const left = square.x - halfSize;
    const right = square.x + halfSize;
    const top = square.y - halfSize;
    const bottom = square.y + halfSize;

    return (
      (x >= left - borderThickness && x <= left + borderThickness) ||
      (x >= right - borderThickness && x <= right + borderThickness) ||
      (y >= top - borderThickness && y <= top + borderThickness) ||
      (y >= bottom - borderThickness && y <= bottom + borderThickness)
    );
  };

  const addSquare = useCallback(
    (x: number, y: number) => {
      beginAction();
      const newSquare: Shape = {
        type: "square",
        x,
        y,
        width: SQUARE_INITIAL_SIZE,
        height: SQUARE_INITIAL_SIZE,
        id: Math.random().toString(36).slice(2) + Date.now(),
        size: SQUARE_INITIAL_SIZE,
        color: colorState.state,
      };
      setShapes((prev) => [...prev, newSquare]);
    },
    [colorState.state],
  );

  const isPointOnVector = (vector: VectorCDL, x: number, y: number) => {
    const vectorAB = fastCDLToAB(
      vector.center.x,
      vector.center.y,
      vector.direction,
      vector.length,
    );
    const a: Point = { x: vectorAB[0], y: vectorAB[1] }; //point A
    const b: Point = { x: vectorAB[2], y: vectorAB[3] }; //point A
    const c: Point = { x: x, y: y }; // point c
    const e1 = [b.x - a.x, b.y - a.y]; //AB vector
    const e2 = [-b.y + a.y, b.x - a.x]; //perp AB vector
    const v = [c.x - a.x, c.y - a.y]; //CA vector
    const along = dot(v, e1) / Math.pow(vecLength(e1), 2); //unitized projection along AB
    const across = dot(v, e2) / vecLength(e2); //projection perp AB

    //2. if C is outside paddingSize, return false

    const alongPadding = 0.1;
    const acrossPadding = 30;

    // const pointA:Point = {x: vector.points[0] + paddingSize}
    return (
      along >= alongPadding &&
      along <= 1 - alongPadding &&
      across >= -acrossPadding &&
      across <= acrossPadding
    );
  };

  const isPointOnVectorEndPoint = (
    vector: VectorCDL,
    x: number,
    y: number,
    vectorStart: boolean,
  ) => {
    const vectorAB = fastCDLToAB(
      vector.center.x,
      vector.center.y,
      vector.direction,
      vector.length,
    );
    const padding = 50;

    const left = vectorStart ? vectorAB[0] - padding : vectorAB[2] - padding;
    const right = vectorStart ? vectorAB[0] + padding : vectorAB[2] + padding;
    const top = vectorStart ? vectorAB[1] - padding : vectorAB[3] - padding;
    const bottom = vectorStart ? vectorAB[1] + padding : vectorAB[3] + padding;

    return x >= left && x <= right && y >= top && y <= bottom;
  };

  ///////////////

  const addVector = useCallback(
    (x: number, y: number) => {
      beginAction();
      const center: Point = {
        x: x,
        y: y,
      };
      const newVector: VectorCDL = {
        center: center,
        direction: 0,
        length: 200,
        color: colorState.state,
        id: Math.random().toString(36).slice(2) + Date.now(),
        // angle: getAngle(point1,point2),
        strokeWidth: strokeState.state,
        // center:
      };
      setVectors((prev) => [...prev, newVector]);
      return newVector;
    },
    [colorState.state],
  );

  // Use pointer events to track pointer count
  // use onTouchesDown and onTouchesUp to update pointerCount.
  const drawGesture = Gesture.Pan()
    .minPointers(1)
    .maxPointers(1)
    .runOnJS(true)
    .onTouchesDown((e) => {
      fingerCount.current = e.allTouches.length;
      if (e.allTouches.length === 1) {
        const { x, y } = e.allTouches[0];

        // Check if on any circle (topmost first)
        for (let i = shapes.length - 1; i >= 0; i--) {
          const shape = shapes[i];
          if (shape.type === "circle") {
            if (isPointOnCircleBorder(shape, x, y)) {
              // Start resizing circle
              setIsResizingCircle(true);
              setSelectedCircleId(shape.id);
              circleDragStart.current = { x, y };
              circleOriginalPos.current = {
                x: shape.x,
                y: shape.y,
                size: shape.size,
              };
              return;
            }
            if (isPointInCircle(shape, x, y)) {
              // Start dragging circle
              setIsDraggingCircle(true);

              setSelectedCircleId(shape.id);
              circleDragStart.current = { x, y };
              circleOriginalPos.current = {
                x: shape.x,
                y: shape.y,
                size: shape.size,
              };
              return;
            }
          } else if (shape.type === "square") {
            if (isPointOnSquareBorder(shape, x, y)) {
              // Start resizing square
              setIsResizingSquare(true);
              setSelectedSquareId(shape.id);
              squareDragStart.current = { x, y };
              squareOriginalPos.current = {
                x: shape.x,
                y: shape.y,
                size: shape.size,
              };
              return;
            }
            if (isPointInSquare(shape, x, y)) {
              // Start dragging square
              setIsDraggingSquare(true);
              setSelectedSquareId(shape.id);
              squareDragStart.current = { x, y };
              squareOriginalPos.current = {
                x: shape.x,
                y: shape.y,
                size: shape.size,
              };
              return;
            }
          }
        }

        //////////////////////////////////

        // Check if on any vector
        for (let i = vectors.length - 1; i >= 0; i--) {
          const v = vectors[i];
          // Tap near vector center to edit its text
          const centerHitPadding = 40;
          if (
            x >= v.center.x - centerHitPadding &&
            x <= v.center.x + centerHitPadding &&
            y >= v.center.y - centerHitPadding &&
            y <= v.center.y + centerHitPadding
          ) {
            runOnJS(showVectorTextInput)(v);
            return;
          }
          if (isPointOnVectorEndPoint(v, x, y, true)) {
            setIsMovingVectorStart(true);
            setSelectedVectorId(v.id);
            const vectorAB = fastCDLToAB(
              v.center.x,
              v.center.y,
              v.direction,
              v.length,
            );
            vectorDragStart.current = { x, y };
            vectorOriginalPos.current = {
              x: vectorAB[0], // start point x
              y: vectorAB[1], // start point y
            };
            return;
          }
          if (isPointOnVectorEndPoint(v, x, y, false)) {
            setIsMovingVectorEnd(true);
            setSelectedVectorId(v.id);
            const vectorAB = fastCDLToAB(
              v.center.x,
              v.center.y,
              v.direction,
              v.length,
            );
            vectorDragStart.current = { x, y };
            vectorOriginalPos.current = {
              x: vectorAB[2], // end point x
              y: vectorAB[3], // end point y
            };
            return;
          }
          if (isPointOnVector(v, x, y)) {
            setIsDraggingVector(true);
            setSelectedVectorId(v.id);
            vectorDragStart.current = { x, y };
            vectorOriginalPos.current = {
              x: v.center.x,
              y: v.center.y,
            };
            return;
          }
        }

        /////////////////////////////////////////

        // Check if on any placed text label (topmost first) for drag-or-edit
        for (let i = placedTexts.length - 1; i >= 0; i--) {
          const pt = placedTexts[i];
          if (isPointInPlacedTextInput(pt, x, y)) {
            gestureMode.current = { type: "placed-text-drag", id: pt.id };
            if (!placedTextRefs.current[pt.id]) {
              placedTextRefs.current[pt.id] = { dragOffset: { x: 0, y: 0 } };
            }
            placedTextRefs.current[pt.id].dragOffset = {
              x: x - pt.x,
              y: y - pt.y,
            };
            placedTextRefs.current[pt.id].originalPos = { x: pt.x, y: pt.y };
            return;
          }
        }
        // Check if on the main text input
        if (isPointInTextInput(x, y)) {
          gestureMode.current = "text-drag";
          textInputDragActive.current = true;
          textInputDragOffset.current = {
            x: x - textInputPosRef.current.x,
            y: y - textInputPosRef.current.y,
          };
        } else {
          gestureMode.current = null;
        }
      }
    })
    .onTouchesUp((e) => {
      fingerCount.current = e.allTouches.length;
      // If all pointers are up, reset drag state
      if (fingerCount.current === 0) {
        textInputDragActive.current = false;
        gestureMode.current = null;
      }
    })
    .onBegin(
      runOnJS((e: any) => {
        // If we're dragging the text input or placed text, don't start drawing
        if (
          gestureMode.current === "text-drag" ||
          (gestureMode.current &&
            typeof gestureMode.current === "object" &&
            gestureMode.current.type === "placed-text-drag")
        )
          return;
        handleBegin(e);
      }),
    )
    .onUpdate(
      runOnJS((e: any) => {
        // Handle circle dragging
        if (
          isDraggingCircle &&
          selectedCircleId &&
          circleDragStart.current &&
          circleOriginalPos.current
        ) {
          const dx = e.x - circleDragStart.current.x;
          const dy = e.y - circleDragStart.current.y;
          const newX = circleOriginalPos.current.x + dx;
          const newY = circleOriginalPos.current.y + dy;

          setShapes((prev) =>
            prev.map((shape) =>
              shape.id === selectedCircleId
                ? { ...shape, x: newX, y: newY }
                : shape,
            ),
          );
          return;
        }

        // Handle circle resizing
        if (
          isResizingCircle &&
          selectedCircleId &&
          circleDragStart.current &&
          circleOriginalPos.current
        ) {
          const originalCircle = shapes.find((s) => s.id === selectedCircleId);
          if (!originalCircle) return;

          // Calculate distance from circle center to current touch point
          const dx = e.x - originalCircle.x;
          const dy = e.y - originalCircle.y;
          const currentDistance = Math.sqrt(dx * dx + dy * dy);

          // Set new size based on current distance from center
          const newSize = Math.max(20, currentDistance * 2);

          setShapes((prev) =>
            prev.map((shape) =>
              shape.id === selectedCircleId
                ? { ...shape, size: newSize }
                : shape,
            ),
          );
          return;
        }

        // Handle square dragging
        if (
          isDraggingSquare &&
          selectedSquareId &&
          squareDragStart.current &&
          squareOriginalPos.current
        ) {
          const dx = e.x - squareDragStart.current.x;
          const dy = e.y - squareDragStart.current.y;
          const newX = squareOriginalPos.current.x + dx;
          const newY = squareOriginalPos.current.y + dy;

          setShapes((prev) =>
            prev.map((shape) =>
              shape.id === selectedSquareId
                ? { ...shape, x: newX, y: newY }
                : shape,
            ),
          );
          return;
        }

        // Handle square resizing
        if (
          isResizingSquare &&
          selectedSquareId &&
          squareDragStart.current &&
          squareOriginalPos.current
        ) {
          const originalSquare = shapes.find((s) => s.id === selectedSquareId);
          if (!originalSquare) return;

          // Calculate distance from square center to current touch point
          const dx = e.x - originalSquare.x;
          const dy = e.y - originalSquare.y;
          const currentDistance = Math.sqrt(dx * dx + dy * dy);

          // Set new size based on current distance from center
          const newSize = Math.max(20, currentDistance * 2);

          setShapes((prev) =>
            prev.map((shape) =>
              shape.id === selectedSquareId
                ? { ...shape, size: newSize }
                : shape,
            ),
          );
          return;
        }

        // handle vector dragging

        if (
          isDraggingVector &&
          selectedVectorId &&
          vectorDragStart.current &&
          vectorOriginalPos.current
        ) {
          const dx = e.x - vectorDragStart.current.x;
          const dy = e.y - vectorDragStart.current.y;
          const newX = vectorOriginalPos.current.x + dx;
          const newY = vectorOriginalPos.current.y + dy;

          setVectors((prev) =>
            prev.map((vector) =>
              vector.id === selectedVectorId
                ? { ...vector, center: { x: newX, y: newY } }
                : vector,
            ),
          );
          return;
        }

        // handle vector resizing
        if (
          isMovingVectorStart &&
          selectedVectorId &&
          vectorDragStart.current &&
          vectorOriginalPos.current
        ) {
          setVectors((prev) =>
            prev.map((vector) => {
              if (vector.id === selectedVectorId) {
                const vectorAB = fastCDLToAB(
                  vector.center.x,
                  vector.center.y,
                  vector.direction,
                  vector.length,
                );
                // Update the start point to follow the touch position
                const newVectorCDL = fastABToCDL(
                  e.x,
                  e.y,
                  vectorAB[2],
                  vectorAB[3],
                );
                return {
                  ...vector,
                  center: { x: newVectorCDL[0], y: newVectorCDL[1] },
                  direction: newVectorCDL[2],
                  length: newVectorCDL[3],
                };
              }
              return vector;
            }),
          );
          return;
        }

        if (
          isMovingVectorEnd &&
          selectedVectorId &&
          vectorDragStart.current &&
          vectorOriginalPos.current
        ) {
          setVectors((prev) =>
            prev.map((vector) => {
              if (vector.id === selectedVectorId) {
                const vectorAB = fastCDLToAB(
                  vector.center.x,
                  vector.center.y,
                  vector.direction,
                  vector.length,
                );
                // Update the end point to follow the touch position
                const newVectorCDL = fastABToCDL(
                  vectorAB[0],
                  vectorAB[1],
                  e.x,
                  e.y,
                );
                return {
                  ...vector,
                  center: { x: newVectorCDL[0], y: newVectorCDL[1] },
                  direction: newVectorCDL[2],
                  length: newVectorCDL[3],
                };
              }
              return vector;
            }),
          );
          return;
        }

        /////////////////////////////////

        // If we're dragging the main text input, update its position
        if (
          gestureMode.current === "text-drag" &&
          textInputDragActive.current
        ) {
          const newX = e.x - textInputDragOffset.current.x;
          const newY = e.y - textInputDragOffset.current.y;
          setTextInputPos((prev) => {
            let nx = Math.max(0, Math.min(newX, width - 100));
            let ny = Math.max(0, Math.min(newY, height - 50));
            return { x: nx, y: ny };
          });
          return;
        }
        // If we're dragging a placed text input, update its position
        if (
          gestureMode.current &&
          typeof gestureMode.current === "object" &&
          gestureMode.current.type === "placed-text-drag"
        ) {
          const id = gestureMode.current.id;
          const pt = placedTexts.find((t) => t.id === id);
          if (!pt) return;
          const dragOffset = placedTextRefs.current[id]?.dragOffset || {
            x: 0,
            y: 0,
          };
          const newX = e.x - dragOffset.x;
          const newY = e.y - dragOffset.y;
          setPlacedTexts((prev) =>
            prev.map((t) =>
              t.id === id
                ? {
                    ...t,
                    x: Math.max(0, Math.min(newX, width)),
                    y: Math.max(0, Math.min(newY, height)),
                  }
                : t,
            ),
          );
          return;
        }
        // Otherwise, handle drawing
        handleUpdate(e);
      }),
    )
    .onEnd(
      runOnJS(() => {
        handleEnd();
        // Commit a single undo snapshot for the completed gesture
        commitActionSnapshot();
        // If user was dragging placed text, do not trigger edit
        if (
          gestureMode.current &&
          typeof gestureMode.current === "object" &&
          gestureMode.current.type === "placed-text-drag"
        ) {
          const id = gestureMode.current.id;
          const original = placedTextRefs.current[id]?.originalPos;
          const current = placedTexts.find((t) => t.id === id);
          if (original && current) {
            const moved =
              Math.hypot(current.x - original.x, current.y - original.y) > 8;
            if (!moved) {
              // Treat as intentional tap -> enter edit mode
              setPlacedTexts((prev) =>
                prev.map((t) => (t.id === id ? { ...t, isEditing: true } : t)),
              );
            }
          }
          gestureMode.current = null;
        }
        // Reset circle interaction states
        if (isDraggingCircle || isResizingCircle) {
          setIsDraggingCircle(false);
          setIsResizingCircle(false);
          setSelectedCircleId(null);
          circleDragStart.current = null;
          circleOriginalPos.current = null;
        }
        // Reset square interaction states
        if (isDraggingSquare || isResizingSquare) {
          setIsDraggingSquare(false);
          setIsResizingSquare(false);
          setSelectedSquareId(null);
          squareDragStart.current = null;
          squareOriginalPos.current = null;
        }
        // Reset vector interaction states
        if (isDraggingVector || isMovingVectorEnd || isMovingVectorStart) {
          setIsDraggingVector(false);
          // setIsResizingVector(false);
          setIsMovingVectorEnd(false);
          setIsMovingVectorStart(false);
          setSelectedVectorId(null);
          vectorDragStart.current = null;
          vectorOriginalPos.current = null;
        }
      }),
    )
    .onFinalize(
      runOnJS(() => {
        handleEnd();
        // Commit snapshot if onEnd didn't fire
        commitActionSnapshot();
        // Reset circle interaction states
        if (isDraggingCircle || isResizingCircle) {
          setIsDraggingCircle(false);
          setIsResizingCircle(false);
          setSelectedCircleId(null);
          circleDragStart.current = null;
          circleOriginalPos.current = null;
        }
        // Reset square interaction states
        if (isDraggingSquare || isResizingSquare) {
          setIsDraggingSquare(false);
          setIsResizingSquare(false);
          setSelectedSquareId(null);
          squareDragStart.current = null;
          squareOriginalPos.current = null;
        }

        // Reset vector interaction states
        if (isDraggingVector || isMovingVectorEnd || isMovingVectorStart) {
          setIsDraggingVector(false);
          // setIsResizingVector(false);
          setIsMovingVectorEnd(false);
          setIsMovingVectorStart(false);
          setSelectedVectorId(null);
          vectorDragStart.current = null;
          vectorOriginalPos.current = null;
        }
      }),
    );

  const pinchGesture = Gesture.Pinch()
    .runOnJS(true)
    .onBegin(
      runOnJS(() => {
        lastScale.current = scale.current;
      }),
    )
    .onUpdate(
      runOnJS((e) => {
        scale.current = lastScale.current * e.scale;
        forceUpdate((v) => v + 1);
      }),
    )
    .onEnd(
      runOnJS(() => {
        lastScale.current = scale.current;
      }),
    );

  const panGesture = Gesture.Pan()
    .minPointers(2)
    .runOnJS(true)
    .onBegin(
      runOnJS(() => {
        lastTranslate.current = { ...translate.current };
      }),
    )
    .onUpdate(
      runOnJS((e) => {
        translate.current = {
          x: lastTranslate.current.x + e.translationX,
          y: lastTranslate.current.y + e.translationY,
        };
        forceUpdate((v) => v + 1);
      }),
    )
    .onEnd(
      runOnJS(() => {
        lastTranslate.current = { ...translate.current };
      }),
    );

  const composedGesture = Gesture.Simultaneous(
    pinchGesture,
    panGesture,
    drawGesture,
  );

  const handleSave = useCallback(async () => {
    try {
      setIsSaving(true); // Enable SkiaText rendering

      // Wait a bit for the component to re-render with SkiaText
      await new Promise((resolve) => setTimeout(resolve, 100));

      const snapshot = ref.current?.makeImageSnapshot();
      if (!snapshot) {
        return;
      }

      const pngBytes = snapshot.encodeToBytes();
      const fileName = `annotation_${Date.now()}.png`;
      const fileUri = FileSystem.cacheDirectory + fileName;
      let base64: string;
      if (typeof Buffer !== "undefined") {
        base64 = Buffer.from(pngBytes).toString("base64");
      } else if (typeof btoa !== "undefined") {
        base64 = btoa(String.fromCharCode(...pngBytes));
      } else {
        throw new Error("No base64 encoding available");
      }
      await FileSystem.writeAsStringAsync(fileUri, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      onSave({
        uri: fileUri,
        fileName,
        base64,
      });
    } catch (e) {
      console.error("Failed to save annotation image:", e);
    }
  }, [ref, onSave]);
  // --- Handle TextInput submit: store text and position, then clear input ---
  const handleTextInputSubmit = useCallback(() => {
    if (textInputValue.trim() === "") return;

    // If we have a pending vector to attach text to, update that vector
    if (pendingVectorForTextId) {
      beginAction();
      setVectors((prev) =>
        prev.map((v) =>
          v.id === pendingVectorForTextId ? { ...v, text: textInputValue } : v,
        ),
      );
      commitActionSnapshot();
      setPendingVectorForTextId(null);
      setTextInputValue("");
      setIsTextInputVisible(false);
      return;
    }

    // Otherwise, create a standalone placed text
    beginAction();
    setPlacedTexts((prev) => [
      ...prev,
      {
        x: textInputPos.x,
        y: textInputPos.y,
        text: textInputValue,
        id: Math.random().toString(36).slice(2) + Date.now(),
        backgroundColor: "#ffffff",
        isEditing: false,
      },
    ]);
    commitActionSnapshot();
    setTextInputValue("");
    setIsTextInputVisible(false); // Hide the temporary input
    // Dismiss keyboard: handled by blurOnSubmit
  }, [textInputValue, textInputPos.x, textInputPos.y, pendingVectorForTextId]);

  const handlePlacedTextChange = useCallback((id: string, newText: string) => {
    setPlacedTexts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, text: newText } : t)),
    );
  }, []);

  const handlePlacedTextSubmit = useCallback((id: string) => {
    beginAction();
    setPlacedTexts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, isEditing: false } : t)),
    );
    commitActionSnapshot();
    Keyboard.dismiss();
  }, []);

  // --- Vector text input handlers ---
  const handleVectorTextInputSubmit = useCallback(() => {
    if (vectorTextInputValue.trim() !== "" && selectedVectorForText) {
      beginAction();
      setVectors((prev) =>
        prev.map((vector) =>
          vector.id === selectedVectorForText
            ? { ...vector, text: vectorTextInputValue }
            : vector,
        ),
      );
      commitActionSnapshot();
      setVectorTextInputValue("");
      setIsVectorTextInputVisible(false);
      setSelectedVectorForText(null);
    }
  }, [vectorTextInputValue, selectedVectorForText]);

  const showVectorTextInput = useCallback(
    (vector: VectorCDL) => {
      // Reuse the main centered text input UX, open keyboard and center UI
      setTextInputPos({
        x: Math.max(0, width / 2 - 50),
        y: Math.max(0, height / 2 - 25),
      });
      setIsTextInputVisible(true);
      setTextInputValue(vector.text ?? "");
      setPendingVectorForTextId(vector.id);
    },
    [width, height],
  );

  // --- Show text input at center ---
  const showTextInputAtCenter = useCallback(() => {
    if (width > 0 && height > 0) {
      setTextInputPos({
        x: width / 2 - 50, // 100px width/2
        y: height / 2 - 25, // 50px height/2
      });
      setIsTextInputVisible(true);
      setTextInputValue("");
    }
  }, [width, height]);

  ////////////////////////////////////////////////////////////////

  // canvas output

  const inset = useSafeAreaInsets();

  return (
    <>
      <SafeAreaView style={{ flex: 1 }}>
        <VStack className="py-4 px-4 gap-4">
          <HStack className="justify-between z-10">
            <TouchableOpacity
              className="p-1 rounded-full bg-background-black65Percent"
              onPress={onClose}
            >
              <X color="white" />
            </TouchableOpacity>
            <HStack className="gap-2">
              <TouchableOpacity
                className="p-1 rounded-full bg-background-black65Percent"
                onPress={handleUndo}
              >
                <Undo2 color="white" />
              </TouchableOpacity>
              <TouchableOpacity
                className="p-1 rounded-full bg-background-black65Percent"
                onPress={handleRedo}
              >
                <Redo2 color="white" />
              </TouchableOpacity>
            </HStack>
            <TouchableOpacity
              className="py-1 px-2 rounded-full bg-background-black65Percent"
              onPress={handleSave}
            >
              <Text size="md" className="text-white">
                Done
              </Text>
            </TouchableOpacity>
          </HStack>
          <HStack className="flex-row-reverse relative z-10">
            <TouchableOpacity
              className="p-3 rounded-full bg-background-black65Percent"
              onPress={() => strokeState.setIsSelected(!strokeState.isSelected)}
            >
              {renderStrokeIcon(strokeState.state)}
            </TouchableOpacity>

            {strokeState.isSelected && (
              <HStack className="gap-2 rounded-full absolute -bottom-[200%] right-0 overflow-hidden">
                <BlurView
                  intensity={80}
                  className="flex flex-row gap-4 p-2 bg-background-black65Percent"
                >
                  <TouchableOpacity
                    className={classNames(
                      "p-3 rounded-full bg-background-black65Percent",
                      { "bg-info-500": strokeState.state === STROKE_THIN },
                    )}
                    onPress={() => strokeState.setState(STROKE_THIN)}
                  >
                    {renderStrokeIcon(STROKE_THIN)}
                  </TouchableOpacity>
                  <TouchableOpacity
                    className={classNames(
                      "p-3 rounded-full bg-background-black65Percent",
                      { "bg-info-500": strokeState.state === STROKE_MEDIUM },
                    )}
                    onPress={() => strokeState.setState(STROKE_MEDIUM)}
                  >
                    {renderStrokeIcon(STROKE_MEDIUM)}
                  </TouchableOpacity>
                  <TouchableOpacity
                    className={classNames(
                      "p-3 rounded-full bg-background-black65Percent",
                      { "bg-info-500": strokeState.state === STROKE_THICK },
                    )}
                    onPress={() => strokeState.setState(STROKE_THICK)}
                  >
                    {renderStrokeIcon(STROKE_THICK)}
                  </TouchableOpacity>
                </BlurView>
              </HStack>
            )}
          </HStack>
        </VStack>
        <View
          className="flex-1 justify-center bg-black items-center flex-col overflow-hidden"
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            containerRef.current = { width, height };
            setIsLayouted(true);
          }}
          style={{
            transform: [
              { translateX: translate.current.x },
              { translateY: translate.current.y },
              { scale: scale.current },
            ],
          }}
        >
          <GestureDetector gesture={composedGesture}>
            <Box className="flex-1 relative">
              {isLayouted && (
                <Canvas
                  style={{
                    width,
                    height,
                  }}
                  ref={ref}
                >
                  <Image
                    image={image}
                    fit="fitWidth"
                    x={0}
                    y={0}
                    width={width}
                    height={height}
                  />
                  {paths.map((drawn, idx) => (
                    <Path
                      key={idx}
                      path={smoothPointsToBezier(drawn.points)}
                      color={drawn.color}
                      style="stroke"
                      strokeWidth={drawn.strokeWidth}
                      strokeJoin="round"
                      strokeCap="round"
                    />
                  ))}

                  {/* Render placed texts as SkiaText for saving */}

                  {isSaving &&
                    placedTexts.map((pt) => {
                      return (
                        <>
                          <RoundedRect
                            key={`${pt.id}_bg`}
                            x={pt.x - 10}
                            y={pt.y - 10}
                            width={pt.text.length * 14 + 20}
                            height={50}
                            r={10}
                            color="#ffffff"
                          />
                          <SkiaText
                            key={pt.id}
                            x={pt.x}
                            y={pt.y + 25}
                            text={pt.text}
                            color="#3B82F6"
                            font={font}
                          />
                        </>
                      );
                    })}
                  {shapes.map(renderShape)}
                  {vectors.map((v) => (
                    <React.Fragment key={v.id}>
                      {renderVector(v)}
                    </React.Fragment>
                  ))}
                </Canvas>
              )}
              {/* Render placed texts as draggable and editable TextInputs */}
              {!isSaving &&
                placedTexts.map((pt) => {
                  const text = pt.text;
                  const approxWidth = (text?.length ?? 0) * 14 + 20;
                  const widthPx = Math.max(100, approxWidth);
                  return (
                    <View
                      key={pt.id}
                      style={{
                        position: "absolute",
                        left: pt.x - widthPx / 2,
                        top: pt.y - 25,
                        width: widthPx,
                        height: 50,
                        backgroundColor: "#ffffff",
                        justifyContent: "center",
                        alignItems: "center",
                        borderRadius: 10,
                        zIndex: 15,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                      }}
                    >
                      {pt.isEditing ? (
                        <TextInput
                          ref={(el) => (inputRefs.current[pt.id] = el)}
                          pointerEvents="box-only"
                          selectTextOnFocus={true}
                          value={pt.text}
                          onChangeText={(text) =>
                            handlePlacedTextChange(pt.id, text)
                          }
                          className="w-full h-full bg-transparent text-center text-[24px] text-blue-500"
                          autoFocus={true}
                          multiline
                          returnKeyType="done"
                          blurOnSubmit={true}
                          onSubmitEditing={() => {
                            handlePlacedTextSubmit(pt.id);
                            commitActionSnapshot();
                          }}
                          onBlur={() => {
                            handlePlacedTextSubmit(pt.id);
                            commitActionSnapshot();
                          }}
                          style={{ fontFamily: "Geist-Medium" }}
                        />
                      ) : (
                        <Text
                          className="text-blue-500 text-[24px]"
                          style={{
                            textAlign: "center",
                            fontFamily: "Geist-Medium",
                            width: "100%",
                          }}
                        >
                          {pt.text}
                        </Text>
                      )}
                    </View>
                  );
                })}
              {isTextInputVisible && (
                <View
                  className="p-1 absolute justify-center items-center rounded-lg z-20 bg-gray-200"
                  style={{
                    left: textInputPos.x,
                    top: textInputPos.y,
                    minWidth: 100,
                    minHeight: 20,
                  }}
                  pointerEvents={
                    Platform.OS === "android" ? "none" : "box-none"
                  }
                >
                  <TextInput
                    pointerEvents="box-only"
                    selectTextOnFocus={false}
                    editable={true}
                    autoFocus={true}
                    value={textInputValue}
                    onChangeText={setTextInputValue}
                    className="w-full h-full bg-transparent text-center text-[24px] text-blue-500"
                    placeholder="Enter text"
                    multiline
                    returnKeyType="done"
                    blurOnSubmit={true}
                    onSubmitEditing={handleTextInputSubmit}
                  />
                </View>
              )}
              {isVectorTextInputVisible && (
                <View
                  className="p-1 absolute justify-center items-center rounded-lg z-20"
                  style={{
                    left: vectorTextInputPos.x,
                    top: vectorTextInputPos.y,
                    minWidth: 100,
                    minHeight: 20,
                    backgroundColor: "#ffffff",
                  }}
                  pointerEvents={
                    Platform.OS === "android" ? "none" : "box-none"
                  }
                >
                  <TextInput
                    pointerEvents="box-only"
                    selectTextOnFocus={false}
                    editable={true}
                    autoFocus={true}
                    value={vectorTextInputValue}
                    onChangeText={setVectorTextInputValue}
                    className="w-full h-full bg-transparent text-center text-[24px] text-blue-500"
                    placeholder="Enter vector text"
                    multiline
                    returnKeyType="done"
                    blurOnSubmit={true}
                    onSubmitEditing={handleVectorTextInputSubmit}
                  />
                </View>
              )}
            </Box>
          </GestureDetector>
        </View>
        <VStack className="py-4 px-4 gap-4">
          <HStack className="flex-row justify-center relative z-10 gap-2">
            <TouchableOpacity
              className="w-[40] h-[40] rounded-full"
              style={{ backgroundColor: colorState.state }}
              onPress={() => colorState.setIsSelected(!colorState.isSelected)}
            ></TouchableOpacity>
            {colorState.isSelected && (
              <HStack className="gap-2 rounded-full absolute -top-[200%] right-0 overflow-hidden">
                <BlurView
                  intensity={80}
                  className="flex flex-row gap-4 p-2 bg-background-black65Percent"
                >
                  {COLORS.map((color, idx) => (
                    <TouchableOpacity
                      key={idx}
                      className="w-[40] h-[40] rounded-full bg-background-black65Percent"
                      onPress={() => colorState.setState(color)}
                      style={{
                        backgroundColor: color,
                        borderWidth: colorState.state === color ? 2 : 0,
                        borderColor: "white",
                      }}
                    ></TouchableOpacity>
                  ))}
                </BlurView>
              </HStack>
            )}

            <TouchableOpacity
              className="p-3 rounded-full bg-background-black65Percent"
              onPress={showTextInputAtCenter}
            >
              <TypeIcon color="white" size={18} />
            </TouchableOpacity>
            <TouchableOpacity
              className="p-3 rounded-full bg-background-black65Percent"
              onPress={() => shapeState.setIsSelected(!shapeState.isSelected)}
            >
              <Shapes color="white" size={18} />
            </TouchableOpacity>
            {shapeState.isSelected && (
              <HStack className="gap-2 rounded-full absolute -top-[200%] overflow-hidden">
                <BlurView
                  intensity={80}
                  className="flex flex-row gap-4 p-2 bg-background-black65Percent"
                >
                  {/* Square button */}
                  <TouchableOpacity
                    className="p-3 rounded-full bg-background-black65Percent"
                    onPress={() => {
                      // Add square at center of screen
                      if (width > 0 && height > 0) {
                        addSquare(width / 2, height / 2);
                      }
                    }}
                  >
                    <View
                      style={{
                        width: 18,
                        height: 18,
                        borderWidth: 2,
                        borderColor: "white",
                      }}
                    />
                  </TouchableOpacity>
                  {/* Circle button */}
                  <TouchableOpacity
                    className="p-3 rounded-full bg-background-black65Percent"
                    onPress={() => {
                      // Add circle at center of screen
                      if (width > 0 && height > 0) {
                        addCircle(width / 2, height / 2);
                      }
                    }}
                  >
                    <Circle color="white" size={20} />
                  </TouchableOpacity>
                </BlurView>
              </HStack>
            )}
            <TouchableOpacity
              className="p-3 rounded-full bg-background-black65Percent"
              onPress={() => {
                // Add vector at center of screen and show text input
                if (width > 0 && height > 0) {
                  const newVector = addVector(width / 2, height / 2);
                  // Show text input immediately using the returned vector
                  showVectorTextInput(newVector);
                }
              }}
            >
              <Ruler color="white" size={18} />
            </TouchableOpacity>
          </HStack>
        </VStack>
      </SafeAreaView>
    </>
  );
};

export default ImageAnnotation;
