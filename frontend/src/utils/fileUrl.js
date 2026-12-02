export const fileUrl = (path, download = false) => {
  if (!path) return "";
  if (path.startsWith("data:") || path.startsWith("blob:")) {
    return path;
  }
  
  // Ensure clean path with leading slash
  let resolvedUrl = path;
  if (!path.startsWith("http://") && !path.startsWith("https://")) {
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    const baseUrl =
      import.meta.env.VITE_SERVER_URL ||
      (typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
        ? "http://localhost:5000"
        : "https://acadx-backend.onrender.com");
    resolvedUrl = `${baseUrl}${cleanPath}`;
  }
  
  if (download) {
    const separator = resolvedUrl.includes("?") ? "&" : "?";
    return `${resolvedUrl}${separator}download=true`;
  }
  
  return resolvedUrl;
};

/**
 * Programmatic file download helper with Blob fallback
 */
export const downloadFile = async (path, defaultFilename = "download") => {
  if (!path) return;
  const url = fileUrl(path, true);
  
  try {
    const response = await fetch(url);
    if (!response.ok) {
      // If server returned 404 or error, fallback to direct open so user sees error/notice
      window.open(url, "_blank");
      return;
    }
    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = blobUrl;
    
    // Determine extension or filename from path
    let filename = defaultFilename;
    const cleanPath = path.split("?")[0];
    const extMatch = cleanPath.match(/\.([0-9a-z]+)$/i);
    if (extMatch && !defaultFilename.includes(".")) {
      filename = `${defaultFilename}.${extMatch[1]}`;
    }
    
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);
  } catch (err) {
    console.warn("Direct blob download fallback to window.open:", err);
    window.open(url, "_blank");
  }
};


