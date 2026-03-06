type RedirectSystemPathParams = {
  path: string;
  initial: boolean;
};

export const redirectSystemPath = ({
  path,
}: RedirectSystemPathParams): string => {
  if (!path) {
    return path;
  }

  // Share extension deep links use `...://dataUrl=<shareKey>#...`
  // and do not map to file-based routes directly.
  if (path.includes("dataUrl=")) {
    return "/share-intake";
  }

  return path;
};
