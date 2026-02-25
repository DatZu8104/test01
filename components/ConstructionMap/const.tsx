export const makeInjectHTML = (injectJs: string) => `<!DOCTYPE html>
<html>

<head>
  <meta charset="UTF-8">
  <title>PDF Viewer with Touch</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link
    href="https://fonts.googleapis.com/css2?family=Geist:wght@100..900&family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap"
    rel="stylesheet">
  <style>
    html,
    body {
      margin: 0;
      overflow: hidden;
      touch-action: none;
      font-family: geist;
    }

    #canvas-container {
      width: 100vw;
      height: 100vh;
      position: relative;
      background: #eee;
    }

    canvas {
      position: absolute;
      cursor: grab;
    }

    .pin-location-hint {
      position: fixed;
      z-index: 9999;
      width: 100vw;
      height: 100vh;
      top: 0;
      left: 0;
      display: flex;
      justify-content: center;
      align-items: center;
      display: none;

      .pin-location-hint-overlay {
        background-color: #000000;
        opacity: 0.2;
        position: absolute;
        width: 100vw;
        height: 100vh;
        left: 0;
        top: 0;
        z-index: 1;
      }

      .pin-location-hint-text {
        margin: 0;
        position: fixed;
        z-index: 100;
        border: solid 1px #D3D3D3;
        padding: 1rem 2rem;
        color: #525252;
        border-radius: 85px;
        background: #FFFFFF;
        font-size: 2.5rem;
        user-select: none;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
      }
    }
  </style>
</head>

<body>
  <div id="canvas-container">
    <canvas id="pdf-canvas"></canvas>
  </div>
  <div id="pin-location-hint" class="pin-location-hint">
    <div class="pin-location-hint-overlay"></div>
    <p class="pin-location-hint-text">tap to pin location</p>
  </div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>
</body>

<script>
  ${injectJs}

    window.onload = function () {
      try {
        const PIN_IMAGE_WIDTH = 48 * 2;
        const PIN_IMAGE_HEIGHT = 48 * 2;
        const THUMBNAIL_WIDTH = 48 * 3;     
        const THUMBNAIL_HEIGHT = 48 * 3; 
        const taskImage = new Image();
        taskImage.src =
          "https://construction-canvas-map.on-site.io/task-pin.svg";

        const imagePinImage = new Image();
        imagePinImage.src =
          "https://construction-canvas-map.on-site.io/image-pin.svg";

        const taskPinActiveImage = new Image();
        taskPinActiveImage.src =
          "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0NCIgaGVpZ2h0PSI1NSIgdmlld0JveD0iMCAwIDQ0IDU1IiBmaWxsPSJub25lIj4KPHBhdGggZD0iTTQyLjU5OTYgMjEuNzk5OEM0Mi41OTk2IDI5LjE3NjMgMzkuMTg0OCAzNi44ODY2IDMyLjkwNTMgNDQuMTA5NEwzMi45MDYyIDQ0LjExMDRDMzAuMDg0MiA0Ny4zNzUxIDI2LjkwNzcgNTAuMzE1NSAyMy40MzU1IDUyLjg3NzlMMjMuNDI1OCA1Mi44ODU3TDIzLjQxNSA1Mi44OTI2QzIyLjk0NDMgNTMuMjIyMyAyMi4zODMzIDUzLjM5OTQgMjEuODA4NiA1My4zOTk0QzIxLjIzMzkgNTMuMzk5MyAyMC42NzI4IDUzLjIyMjMgMjAuMjAyMSA1Mi44OTI2TDIwLjE5MjQgNTIuODg1N0wyMC4xODM2IDUyLjg3ODlDMTYuNzA1NSA1MC4zMTggMTMuNTIzNyA0Ny4zNzc0IDEwLjY5NjMgNDQuMTEyM1Y0NC4xMTMzQzQuNDA1NzMgMzYuODg5MSAxIDI5LjE3NjUgMSAyMS43OTk4VjIxLjc5ODhMMS4wMDY4NCAyMS4yODIyQzEuMTQ0OTUgMTUuOTU1MyAzLjMyMTM4IDEwLjg3NTkgNy4wOTg2MyA3LjA5ODYzQzEwLjk5NzggMy4xOTk0NSAxNi4yODQ2IDEuMDA2MjcgMjEuNzk4OCAxSDIxLjgwMDhMMjIuMzE3NCAxLjAwNjg0QzI3LjY0NDQgMS4xNDQ4NSAzMi43MjM3IDMuMzIxNDEgMzYuNTAxIDcuMDk4NjNDNDAuNDAwMiAxMC45OTc4IDQyLjU5MzMgMTYuMjg0NiA0Mi41OTk2IDIxLjc5ODhWMjEuNzk5OFoiIGZpbGw9IiNGRkFEM0EiIHN0cm9rZT0iI0ZGRDM5NCIgc3Ryb2tlLXdpZHRoPSIyIi8+CjxwYXRoIGQ9Ik0yMS42MDA2IDUuODAwMjlDMjUuOTc1MSA1LjgwNTI2IDMwLjE2OTQgNy41NDQ5MSAzMy4yNjI3IDEwLjYzODJDMzYuMzU2IDEzLjczMTUgMzguMDk1NiAxNy45MjU3IDM4LjEwMDYgMjIuMzAwM0MzOC4xMDA2IDI4LjE4NzggMzUuMzcyNSAzNC40Mjc4IDMwLjIyNTYgNDAuMzQ3MkMyNy45MTQyIDQzLjAyMTEgMjUuMzEyNyA0NS40MzAxIDIyLjQ2ODggNDcuNTI4OEMyMi4yMTY3IDQ3LjcwNTQgMjEuOTE2MiA0Ny44MDAyIDIxLjYwODQgNDcuODAwM0MyMS4zMDA1IDQ3LjgwMDMgMjAuOTk5MyA0Ny43MDU1IDIwLjc0NzEgNDcuNTI4OEMxNy44OTc5IDQ1LjQzMSAxNS4yOTE2IDQzLjAyMiAxMi45NzU2IDQwLjM0NzJDNy44MjEyMSAzNC40Mjc4IDUuMTAwNTkgMjguMTg3OCA1LjEwMDU5IDIyLjMwMDNDNS4xMDU1NSAxNy45MjU3IDYuODQ1MiAxMy43MzE1IDkuOTM4NDggMTAuNjM4MkMxMy4wMzE4IDcuNTQ0OTEgMTcuMjI2IDUuODA1MjYgMjEuNjAwNiA1LjgwMDI5Wk0yMS42MDA2IDEyLjY3NTNDMTkuNTk4MSAxMi42NzUzIDE3LjY0MDYgMTMuMjY4OSAxNS45NzU2IDE0LjM4MTNDMTQuMzEwNiAxNS40OTM5IDEzLjAxMjQgMTcuMDc1MyAxMi4yNDYxIDE4LjkyNTNDMTEuNDc5OCAyMC43NzU0IDExLjI3OTIgMjIuODExOCAxMS42Njk5IDI0Ljc3NTlDMTIuMDYwNiAyNi43Mzk4IDEzLjAyNTUgMjguNTQzNSAxNC40NDE0IDI5Ljk1OTVDMTUuODU3NCAzMS4zNzU0IDE3LjY2MSAzMi4zNDAzIDE5LjYyNSAzMi43MzFDMjEuNTg5MSAzMy4xMjE2IDIzLjYyNTUgMzIuOTIxMSAyNS40NzU2IDMyLjE1NDhDMjcuMzI1NiAzMS4zODg0IDI4LjkwNyAzMC4wOTAzIDMwLjAxOTUgMjguNDI1M0MzMS4xMzIgMjYuNzYwMyAzMS43MjU2IDI0LjgwMjcgMzEuNzI1NiAyMi44MDAzQzMxLjcyMjYgMjAuMTE1OSAzMC42NTUgMTcuNTQyMiAyOC43NTY4IDE1LjY0NEMyNi44NTg3IDEzLjc0NTkgMjQuMjg1IDEyLjY3ODMgMjEuNjAwNiAxMi42NzUzWk0yMC4wNjQ1IDE1LjA3NjdDMjEuNTkyIDE0Ljc3MjkgMjMuMTc1MyAxNC45Mjg5IDI0LjYxNDMgMTUuNTI0OUMyNi4wNTMyIDE2LjEyMDkgMjcuMjgzMSAxNy4xMzAzIDI4LjE0ODQgMTguNDI1M0MyOS4wMTM3IDE5LjcyMDMgMjkuNDc1NiAyMS4yNDI4IDI5LjQ3NTYgMjIuODAwM0MyOS40NzM0IDI0Ljg4ODIgMjguNjQzNCAyNi44OTAzIDI3LjE2NyAyOC4zNjY3QzI1LjY5MDYgMjkuODQzMSAyMy42ODg1IDMwLjY3MzEgMjEuNjAwNiAzMC42NzUzQzIwLjA0MzEgMzAuNjc1MyAxOC41MjA2IDMwLjIxMzQgMTcuMjI1NiAyOS4zNDgxQzE1LjkzMDYgMjguNDgyOCAxNC45MjEyIDI3LjI1MjkgMTQuMzI1MiAyNS44MTRDMTMuNzI5MiAyNC4zNzUxIDEzLjU3MzEgMjIuNzkxNyAxMy44NzcgMjEuMjY0MkMxNC4xODA4IDE5LjczNjYgMTQuOTMwOSAxOC4zMzMzIDE2LjAzMjIgMTcuMjMxOUMxNy4xMzM2IDE2LjEzMDYgMTguNTM2OSAxNS4zODA1IDIwLjA2NDUgMTUuMDc2N1pNMjUuMzUxNiAxOS40MjMzQzI1LjIwMzcgMTkuNDIzMSAyNS4wNTY2IDE5LjQ1MTkgMjQuOTE5OSAxOS41MDgzQzI0Ljc4MzQgMTkuNTY0NyAyNC42NTkzIDE5LjY0NzIgMjQuNTU0NyAxOS43NTE1TDIwLjEwMDYgMjQuMjA2NUwxOC42NDY1IDIyLjc1NDRDMTguNTQxOSAyMi42NDk4IDE4LjQxNzggMjIuNTY2OSAxOC4yODEyIDIyLjUxMDNDMTguMTQ0NSAyMi40NTM2IDE3Ljk5NzYgMjIuNDI0MyAxNy44NDk2IDIyLjQyNDNDMTcuNzAxNiAyMi40MjQzIDE3LjU1NDcgMjIuNDUzNiAxNy40MTggMjIuNTEwM0MxNy4yODE0IDIyLjU2NjkgMTcuMTU3MyAyMi42NDk5IDE3LjA1MjcgMjIuNzU0NEMxNi45NDgyIDIyLjg1OSAxNi44NjUyIDIyLjk4MyAxNi44MDg2IDIzLjExOTZDMTYuNzUyIDIzLjI1NjQgMTYuNzIyNyAyMy40MDMzIDE2LjcyMjcgMjMuNTUxM0MxNi43MjI3IDIzLjY5OTIgMTYuNzUyIDIzLjg0NjIgMTYuODA4NiAyMy45ODI5QzE2Ljg2NTIgMjQuMTE5NSAxNi45NDgyIDI0LjI0MzYgMTcuMDUyNyAyNC4zNDgxTDE5LjMwMjcgMjYuNTk4MUMxOS40MDcyIDI2LjcwMyAxOS41MzEzIDI2Ljc4NjUgMTkuNjY4IDI2Ljg0MzNDMTkuODA0NyAyNi45IDE5Ljk1MTYgMjYuOTI5MiAyMC4wOTk2IDI2LjkyOTJDMjAuMjQ3NyAyNi45MjkyIDIwLjM5NDUgMjYuOSAyMC41MzEyIDI2Ljg0MzNDMjAuNjY4IDI2Ljc4NjUgMjAuNzkyIDI2LjcwMyAyMC44OTY1IDI2LjU5ODFMMjYuMTQ2NSAyMS4zNDgxQzI2LjI1MTMgMjEuMjQzNyAyNi4zMzQ4IDIxLjExOTYgMjYuMzkxNiAyMC45ODI5QzI2LjQ0ODQgMjAuODQ2MiAyNi40Nzc1IDIwLjY5OTMgMjYuNDc3NSAyMC41NTEzQzI2LjQ3NzUgMjAuNDAzMiAyNi40NDg0IDIwLjI1NjQgMjYuMzkxNiAyMC4xMTk2QzI2LjMzNDggMTkuOTgyOSAyNi4yNTEzIDE5Ljg1ODkgMjYuMTQ2NSAxOS43NTQ0QzI2LjA0MjMgMTkuNjQ5NyAyNS45MTg2IDE5LjU2NjEgMjUuNzgyMiAxOS41MDkzQzI1LjY0NTkgMTkuNDUyNSAyNS40OTkzIDE5LjQyMzcgMjUuMzUxNiAxOS40MjMzWiIgZmlsbD0iI0I5NzAwQSIvPgo8L3N2Zz4=";
        /**
         * @typedef {'task' | 'image'} PinType
         */

        /**
         * @typedef {Object} Pin
         * @property {number} x
         * @property {number} y
         * @property {string} [color]
         * @property {PinType} type
         */

        const container = document.getElementById("canvas-container");
        const canvas = document.getElementById("pdf-canvas");
        const offscreen = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        const offCtx = offscreen.getContext("2d");

        /**
         * @type {string}
         */
        const captureImage = window.captureImage;
        /**
         * @type {string}
         */
        const url = window.url;
        /**
         * @type {PinType}
         */
        const pinType = window.pinType || "image";
        const SCALE_THRESHOLD = 0.15;
        // User-relative zoom threshold: how much more than initial zoom
        // before switching from pin icon to thumbnail image.
        // Increase this value to require more zoom before showing thumbnails.
        const ZOOM_DETAIL_THRESHOLD = 2;
        let scale = 1;
        let initialScale = 1;
        let translate = { x: 0, y: 0 };

        /** @type {Pin} */
        const pin = window.initialPin || { x: -999999, y: -999999 };
        /** @type {Pin[]} */
        let pins =
          window.pins?.map(({ cx, cy, x, y, ...rest }) => ({
            ...rest,
            // backward compatible, since old code use cx/cy;
            x: cx || x,
            y: cy || y,
          })) || [];

        let isDragging = false,
          startX = 0,
          startY = 0,
          isPressed = false;
        let pinchStartDist = null,
          pinchStartScale = null;
        let isAnimating = false;
        let selectedPinId = null; // Track which pin is currently active/selected

        /**
         * Easing function for smooth animation (ease-out)
         * @param {number} t - progress from 0 to 1
         * @returns {number}
         */
        function easeOutCubic(t) {
          return 1 - Math.pow(1 - t, 3);
        }

        /**
         * Animate translate to target position
         * @param {number} targetX - target translate.x
         * @param {number} targetY - target translate.y
         * @param {number} duration - animation duration in ms (default 300ms)
         */
        function animateToPosition(targetX, targetY, duration = 300) {
          if (isAnimating) return;

          isAnimating = true;
          const startX = translate.x;
          const startY = translate.y;
          const startTime = performance.now();

          function animate(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const easedProgress = easeOutCubic(progress);

            translate.x = startX + (targetX - startX) * easedProgress;
            translate.y = startY + (targetY - startY) * easedProgress;

            draw();

            if (progress < 1) {
              requestAnimationFrame(animate);
            } else {
              isAnimating = false;
            }
          }

          requestAnimationFrame(animate);
        }

        // Load PDF and render once
        pdfjsLib
          .getDocument(window?.url)
          .promise.then((pdf) => pdf.getPage(1))
          .then((page) => {
            const IOS_LIMIT_CANVAS_SIZE = 67108864;
            const ONE_FIFTY_MB = 150000000;
            let viewportScale = 2;
            let viewport = page.getViewport({ scale: viewportScale });

            while (
              viewport.width * viewport.height < IOS_LIMIT_CANVAS_SIZE &&
              viewport.width * viewport.height * 4 < ONE_FIFTY_MB
            ) {
              viewportScale += 1;
              viewport = page.getViewport({ scale: viewportScale });
            }

            viewportScale -= 1;
            viewport = page.getViewport({ scale: viewportScale });

            pdfViewport = viewport;

            offscreen.width = viewport.width;
            offscreen.height = viewport.height;
            const INITIAL_INSET = 100;
            // Get the smaller value to make it fit both width and height
            scale = Math.min(
              (window.innerWidth - INITIAL_INSET) / viewport.width,
              (window.innerHeight - INITIAL_INSET) / viewport.height,
            );
            initialScale = scale;
            translate.x = INITIAL_INSET / 2;
            translate.y = INITIAL_INSET / 2;
            return page.render({ canvasContext: offCtx, viewport }).promise;
          })
          .then(() => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            draw();
          });

        // Cache thumbnail Image instances to avoid frame-by-frame churn
        const thumbnailCache = new Map();

        /**
         * Get or create cached Image for presigned URL
         * @param {string} url - presigned URL
         * @returns {HTMLImageElement}
         */
        const getPresignedImage = (url) => {
          if (!thumbnailCache.has(url)) {
            const img = new Image();
            // Remove crossOrigin for Android compatibility
            img.onload = () => {
              draw();
            };
            img.onerror = () => {
              thumbnailCache.delete(url);
              draw();
            };
            img.src = url;
            thumbnailCache.set(url, img);
          }
          return thumbnailCache.get(url);
        };

        /**
         * drawPin
         * @param {Pin} _pin
         */
        const drawPin = (_pin) => {
          // Use zoom relative to initial fit-to-screen scale
          const zoomFactor = scale / (initialScale || scale || 1);
          // Only consider thumbnail mode if pin is actually within (or near) the current viewport
          // Expand viewport by a small margin so thumbnails don't instantly flip to icons at edge.
          const THUMBNAIL_VIEW_MARGIN = 75;
          const screenX = _pin.x * scale + translate.x;
          const screenY = _pin.y * scale + translate.y;
          const isInView =
            screenX >= -THUMBNAIL_VIEW_MARGIN &&
            screenX <= canvas.width + THUMBNAIL_VIEW_MARGIN &&
            screenY >= -THUMBNAIL_VIEW_MARGIN &&
            screenY <= canvas.height + THUMBNAIL_VIEW_MARGIN;

          const thumbnailSrc = _pin.thumbnail_url || _pin.presigned_url;
          const shouldBeThumbnail =
            isInView &&
            zoomFactor > ZOOM_DETAIL_THRESHOLD &&
            _pin.type !== "task" &&
            thumbnailSrc;
          const scaleWidth = (shouldBeThumbnail ? THUMBNAIL_WIDTH : PIN_IMAGE_WIDTH) / scale;
          const scaleHeight = (shouldBeThumbnail ? THUMBNAIL_HEIGHT : PIN_IMAGE_HEIGHT) / scale;

          let presignedImage;
          if (thumbnailSrc) {
            presignedImage = getPresignedImage(thumbnailSrc);
          }
          
          const isActive = selectedPinId === _pin.id;

     
          let image;
          let showThumbnail = false;
          
          if (_pin.type === "task") {
            image = isActive ? taskPinActiveImage : taskImage;
          } else if (shouldBeThumbnail) {
            // Show thumbnail
            image = presignedImage;
            showThumbnail = true;
          } else {
            // Show pin icon
            image = imagePinImage;
          }

          const drawImage = () => {
            // Active task pin has different aspect ratio (44:55), adjust to preserve proportion
            const isActiveTaskPin = _pin.type === "task" && isActive;
            const width = isActiveTaskPin ? scaleWidth * (44 / 55) : scaleWidth;
            const height = scaleHeight;
            const x = _pin.x - width / 2;
            const y = _pin.y - height;

            // Show thumbnail instantly without animation
            if (showThumbnail) {
              // Draw image with border-radius at full opacity
              const borderRadius = 30 / scale;
              
              const x1 = x;
              const y1 = y;
              const x2 = x + width;
              const y2 = y + height;

              // STEP 1: Draw shadow (filled rounded rectangle with shadow effect)
              ctx.save();
              ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
              ctx.shadowBlur = 25 / scale;
              ctx.shadowOffsetX = 4;
              ctx.shadowOffsetY = 8 / scale;
              ctx.fillStyle = "#FFFFFF";
              
              ctx.beginPath();
              ctx.moveTo(x1 + borderRadius, y1);
              ctx.lineTo(x2 - borderRadius, y1);
              ctx.quadraticCurveTo(x2, y1, x2, y1 + borderRadius);
              ctx.lineTo(x2, y2 - borderRadius);
              ctx.quadraticCurveTo(x2, y2, x2 - borderRadius, y2);
              ctx.lineTo(x1 + borderRadius, y2);
              ctx.quadraticCurveTo(x1, y2, x1, y2 - borderRadius);
              ctx.lineTo(x1, y1 + borderRadius);
              ctx.quadraticCurveTo(x1, y1, x1 + borderRadius, y1);
              ctx.closePath();
              ctx.fill();
              ctx.restore();

              // STEP 2: Clip and draw the actual image
              ctx.save();
              ctx.beginPath();
              ctx.moveTo(x1 + borderRadius, y1);
              ctx.lineTo(x2 - borderRadius, y1);
              ctx.quadraticCurveTo(x2, y1, x2, y1 + borderRadius);
              ctx.lineTo(x2, y2 - borderRadius);
              ctx.quadraticCurveTo(x2, y2, x2 - borderRadius, y2);
              ctx.lineTo(x1 + borderRadius, y2);
              ctx.quadraticCurveTo(x1, y2, x1, y2 - borderRadius);
              ctx.lineTo(x1, y1 + borderRadius);
              ctx.quadraticCurveTo(x1, y1, x1 + borderRadius, y1);
              ctx.closePath();
              ctx.clip();
              ctx.drawImage(image, x1, y1, width, height);
              ctx.restore();

              // STEP 3: Draw border
              ctx.save();
              ctx.strokeStyle = isActive ? "#0DA6F2" : "#DDDCDB";
              ctx.lineWidth = (isActive ? 6 : 3) / scale;
              ctx.beginPath();
              ctx.moveTo(x1 + borderRadius, y1);
              ctx.lineTo(x2 - borderRadius, y1);
              ctx.quadraticCurveTo(x2, y1, x2, y1 + borderRadius);
              ctx.lineTo(x2, y2 - borderRadius);
              ctx.quadraticCurveTo(x2, y2, x2 - borderRadius, y2);
              ctx.lineTo(x1 + borderRadius, y2);
              ctx.quadraticCurveTo(x1, y2, x1, y2 - borderRadius);
              ctx.lineTo(x1, y1 + borderRadius);
              ctx.quadraticCurveTo(x1, y1, x1 + borderRadius, y1);
              ctx.closePath();
              ctx.stroke();
              ctx.restore();
            } else {
              // Draw image normally without border-radius
              ctx.drawImage(image, x, y, width, height);
            }
          };

          // Draw the pin (onload is handled in getPresignedImage for cached images)
          // Validate thumbnail images before drawing
          if (showThumbnail) {
            if (!image || !image.complete) {
              return;
            }
            if (image.naturalWidth === 0 || image.naturalHeight === 0) {
              if (thumbnailSrc) {
                thumbnailCache.delete(thumbnailSrc);
              }
              image = imagePinImage;
              showThumbnail = false;
            }
          }

          if (!image || !image.complete) {
            return;
          }

          if (image.naturalWidth === 0 || image.naturalHeight === 0) {
            return;
          }

          drawImage();
        };

        // Viewport margin (px) for culling – skip pins outside this margin
        const CULL_MARGIN = 200;

        /** Check if pin is in or near viewport (screen space) */
        function isPinInViewport(p, canvasW, canvasH) {
          const sx = p.x * scale + translate.x;
          const sy = p.y * scale + translate.y;
          return (
            sx >= -CULL_MARGIN &&
            sx <= canvasW + CULL_MARGIN &&
            sy >= -CULL_MARGIN &&
            sy <= canvasH + CULL_MARGIN
          );
        }

        let drawScheduled = false;

        /** Throttled draw – at most one draw per animation frame (reduces lag when many pins) */
        function scheduleDraw() {
          if (drawScheduled) return;
          drawScheduled = true;
          requestAnimationFrame(function () {
            drawScheduled = false;
            doDraw();
          });
        }

        /** Actual draw – clear, transform, draw PDF, draw visible pins only */
        function doDraw() {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.setTransform(scale, 0, 0, scale, translate.x, translate.y);
          ctx.drawImage(offscreen, 0, 0);

          if (isPinInViewport(pin, canvas.width, canvas.height)) {
            drawPin(pin);
          }

          for (const p of pins) {
            if (isPinInViewport(p, canvas.width, canvas.height)) {
              drawPin(p);
            }
          }
        }

        /** Draw immediately (e.g. click, resize). For drag/zoom use scheduleDraw(). */
        function draw() {
          doDraw();
        }

        /** Update pins from React without reloading the page (avoids lag on re-render) */
        window.updatePins = function (newPins) {
          pins = (newPins || []).map(({ cx, cy, x, y, ...rest }) => ({
            ...rest,
            x: cx || x,
            y: cy || y,
          }));
          scheduleDraw();
        };

        canvas.addEventListener("mousedown", (e) => {
          // Stop animation if user starts dragging
          if (isAnimating) {
            isAnimating = false;
          }
          isPressed = true;
          startX = e.clientX;
          startY = e.clientY;
          canvas.style.cursor = "grabbing";
        });

        // Event if mouse leave the canvas dragging still continue
        window.addEventListener("mousemove", (e) => {
          if (!isPressed || isAnimating) return;
          isDragging = true;
          const dx = e.clientX - startX;
          const dy = e.clientY - startY;
          startX = e.clientX;
          startY = e.clientY;
          translate.x += dx;
          translate.y += dy;
          scheduleDraw();
        });

        window.addEventListener("mouseup", () => {
          isDragging = false;
          isPressed = false;
          canvas.style.cursor = "grab";
        });

        container.addEventListener(
          "wheel",
          (e) => {
            e.preventDefault();
            const zoom = e.deltaY < 0 ? 1.1 : 0.9;
            const rect = canvas.getBoundingClientRect();
            const screenX = e.clientX - rect.left;
            const screenY = e.clientY - rect.top;
            const pdfX = (screenX - translate.x) / scale;
            const pdfY = (screenY - translate.y) / scale;

            scale *= zoom;
            translate.x = screenX - pdfX * scale;
            translate.y = screenY - pdfY * scale;
            scheduleDraw();
            checkScaleAndCloseBottomSheet();
          },
          { passive: false },
        );

        container.addEventListener("touchstart", (e) => {
          // Stop animation if user starts touching
          if (isAnimating) {
            isAnimating = false;
          }
          if (e.touches.length === 1) {
            isPressed = true;
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
          } else if (e.touches.length === 2) {
            pinchStartDist = getTouchDistance(e.touches);
            pinchStartScale = scale;
          }
        });

        container.addEventListener(
          "touchmove",
          (e) => {
            // Dont do anything if pinch or drag
            e.preventDefault();

            if (e.touches.length === 1 && isPressed && !isAnimating) {
              isDragging = true;
              const dx = e.touches[0].clientX - startX;
              const dy = e.touches[0].clientY - startY;
              startX = e.touches[0].clientX;
              startY = e.touches[0].clientY;
              translate.x += dx;
              translate.y += dy;
              scheduleDraw();
            } else if (e.touches.length === 2 && pinchStartDist) {
              isDragging = true;
              const newDist = getTouchDistance(e.touches);
              const zoom = newDist / pinchStartDist;
              const rect = canvas.getBoundingClientRect();
              const midX =
                (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
              const midY =
                (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;
              const pdfX = (midX - translate.x) / scale;
              const pdfY = (midY - translate.y) / scale;

              scale = pinchStartScale * zoom;
              translate.x = midX - pdfX * scale;
              translate.y = midY - pdfY * scale;

              scheduleDraw();
              checkScaleAndCloseBottomSheet();
            }
          },
          { passive: false },
        );

        container.addEventListener("touchend", (e) => {
          // User lift the first finger when pin
          if (e.touches.length === 1 && isDragging) {
            isPressed = false;
            pinchStartDist = null;
            return;
          }

          if (e.touches.length === 0 && window.onNewPinPress && !isDragging) {
            // Double tap detected
            const touch = e.changedTouches[0];
            const rect = canvas.getBoundingClientRect();
            const cx = touch.clientX - rect.left;
            const cy = touch.clientY - rect.top;

            pin.x = (cx - translate.x) / scale;
            pin.y = (cy - translate.y) / scale;

            draw();

            requestAnimationFrame(() => {
              window?.ReactNativeWebView?.postMessage(
                JSON.stringify({
                  newPin: pin,
                }),
              );
            });
          }

          isDragging = false;
          isPressed = false;
          pinchStartDist = null;
          // Check scale after pinch ends
          checkScaleAndCloseBottomSheet();
        });

        canvas.addEventListener("dblclick", (e) => {
          const rect = canvas.getBoundingClientRect();
          const cx = e.clientX - rect.left;
          const cy = e.clientY - rect.top;

          pin.x = (cx - translate.x) / scale;
          pin.y = (cy - translate.y) / scale;

          draw();

          requestAnimationFrame(() => {
            window?.ReactNativeWebView?.postMessage(
              JSON.stringify({
                newPin: pin,
              }),
            );
          });
        });

        function getTouchDistance(touches) {
          const dx = touches[0].clientX - touches[1].clientX;
          const dy = touches[0].clientY - touches[1].clientY;
          return Math.hypot(dx, dy);
        }

        /**
         * Check if scale is less than SCALE_THRESHOLD and close bottom sheet if pin is selected
         */
        function checkScaleAndCloseBottomSheet() {
          if (scale < SCALE_THRESHOLD && selectedPinId !== null) {
            selectedPinId = null;
            draw();
            window?.ReactNativeWebView?.postMessage(
              JSON.stringify({
                pressedPin: -1,
              }),
            );
          }
        }

        canvas.addEventListener("click", (e) => {
          const rect = canvas.getBoundingClientRect();
          const cx = e.clientX - rect.left;
          const cy = e.clientY - rect.top;
          const px = (cx - translate.x) / scale;
          const py = (cy - translate.y) / scale;

          let pinWasClicked = false;

          for (const index in pins) {
            const p = pins[index];

            // Calculate dimensions based on whether this pin displays as thumbnail.
            // Use the same logic as drawPin (zoomFactor + viewport check) so hit-test
            // bounds align with the visual rendering.
            const zoomFactor = scale / (initialScale || scale || 1);
            const screenX = p.x * scale + translate.x;
            const screenY = p.y * scale + translate.y;
            const THUMBNAIL_VIEW_MARGIN = 75;
            const isInView =
              screenX >= -THUMBNAIL_VIEW_MARGIN &&
              screenX <= canvas.width + THUMBNAIL_VIEW_MARGIN &&
              screenY >= -THUMBNAIL_VIEW_MARGIN &&
              screenY <= canvas.height + THUMBNAIL_VIEW_MARGIN;

            const shouldBeThumbnail =
              isInView &&
              zoomFactor > ZOOM_DETAIL_THRESHOLD &&
              p.type !== "task" &&
              (p.thumbnail_url || p.presigned_url);
            const scaleWidth =
              (shouldBeThumbnail ? THUMBNAIL_WIDTH : PIN_IMAGE_WIDTH) / scale;
            const scaleHeight =
              (shouldBeThumbnail ? THUMBNAIL_HEIGHT : PIN_IMAGE_HEIGHT) / scale;

            const imageLeft = p.x - scaleWidth / 2;
            const imageRight = p.x + scaleWidth / 2;
            const imageTop = p.y - scaleHeight;
            const imageBottom = p.y;

            const isWithinBounds =
              px >= imageLeft &&
              px <= imageRight &&
              py >= imageTop &&
              py <= imageBottom;

            if (isWithinBounds) {
              pinWasClicked = true;

              if (selectedPinId === p.id) {
                selectedPinId = null;
                draw();
                window?.ReactNativeWebView?.postMessage(
                  JSON.stringify({
                    pressedPin: -1,
                  }),
                );
              } else {
                // Set this pin as active
                selectedPinId = p.id;

                // Center the pin on screen with smooth animation
                const centerX = canvas.width / 2;
                const centerY = canvas.height / 2;

                // Calculate target translate to center the pin
                const targetX = centerX - p.x * scale;
                const targetY = centerY - p.y * scale;

                // Animate to target position
                animateToPosition(targetX, targetY, 300);

                window?.ReactNativeWebView?.postMessage(
                  JSON.stringify({
                    pressedPin: p.id,
                  }),
                );
              }
              break;
            }
          }

          // If no pin was clicked and there's an active pin, deselect it
          if (!pinWasClicked && selectedPinId !== null) {
            selectedPinId = null;
            draw();
            window?.ReactNativeWebView?.postMessage(
              JSON.stringify({
                pressedPin: -1,
              }),
            );
          }
        });

        window.addEventListener("resize", () => {
          canvas.width = window.innerWidth;
          canvas.height = window.innerHeight;
          draw();
        });

        if (window.onNewPinPress && !window.initialPin) {
          document.getElementById("pin-location-hint").style.display = "block";
        }

        window.onBottomSheetClose = function (pin) {
          selectedPinId = null;
          draw();
        };

        window.addEventListener("click", () => {
          document.getElementById("pin-location-hint")?.remove();
        });
        window.addEventListener("touchend", () => {
          document.getElementById("pin-location-hint")?.remove();
        });
      } catch (err) {
        window?.ReactNativeWebView?.postMessage(
          JSON.stringify({
            error: err.message,
          }),
        );
      }
    };
</script>

</html>`;
