/**
 * Google Picker API Integration Utility
 * Compatible with OAuth 2.0 drive.file scope (CASA-free, secure per-file access)
 */

let isScriptLoading = false;
let scriptLoadPromise = null;

export function loadGooglePickerApi() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Picker can only be loaded in a browser."));
  }

  if (window.google?.picker) {
    return Promise.resolve(window.google.picker);
  }

  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise((resolve, reject) => {
    const handleGapiLoaded = () => {
      if (!window.gapi) {
        reject(new Error("Google API (gapi) failed to initialize."));
        return;
      }
      window.gapi.load("picker", {
        callback: () => {
          if (window.google?.picker) {
            resolve(window.google.picker);
          } else {
            reject(new Error("Google Picker failed to load after gapi.load."));
          }
        },
        onerror: () => {
          reject(new Error("Error loading Google Picker library via gapi.load."));
        },
      });
    };

    if (window.gapi) {
      handleGapiLoaded();
      return;
    }

    // Check if script element is already present
    const existingScript = document.querySelector('script[src="https://apis.google.com/js/api.js"]');
    if (existingScript) {
      existingScript.addEventListener("load", handleGapiLoaded);
      existingScript.addEventListener("error", () => reject(new Error("Failed to load Google API script.")));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://apis.google.com/js/api.js";
    script.async = true;
    script.defer = true;
    script.onload = handleGapiLoaded;
    script.onerror = () => {
      reject(new Error("Could not load Google API script from https://apis.google.com/js/api.js"));
    };
    document.body.appendChild(script);
  });

  return scriptLoadPromise;
}

export async function openGooglePicker({
  accessToken,
  developerKey = "",
  appId = "",
  onPicked,
  onCancel,
  onError,
}) {
  try {
    if (!accessToken) {
      throw new Error("No Google Drive access token provided. Please connect your Google account first.");
    }

    await loadGooglePickerApi();

    const google = window.google;
    if (!google?.picker) {
      throw new Error("Google Picker is unavailable. Please check your network connection.");
    }

    // View 1: Folders + Files (allows navigating or selecting folders)
    const docsView = new google.picker.DocsView()
      .setIncludeFolders(true)
      .setSelectFolderEnabled(true);

    // View 2: Flat list of all documents/files across folders
    const allFilesView = new google.picker.DocsView(google.picker.ViewId.DOCS)
      .setIncludeFolders(false);

    const builder = new google.picker.PickerBuilder()
      .enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
      .enableFeature(google.picker.Feature.SUPPORT_DRIVES)
      .setOrigin(window.location.protocol + "//" + window.location.host)
      .setOAuthToken(accessToken)
      .addView(docsView)
      .addView(allFilesView)
      .addView(new google.picker.DocsUploadView())
      .setCallback((data) => {
        const action = data[google.picker.Response.ACTION];
        if (action === google.picker.Action.PICKED) {
          const docs = data[google.picker.Response.DOCUMENTS] || [];
          if (onPicked) {
            onPicked(docs);
          }
        } else if (action === google.picker.Action.CANCEL) {
          if (onCancel) {
            onCancel();
          }
        }
      });

    if (appId) {
      builder.setAppId(appId);
    }
    if (developerKey && developerKey.trim()) {
      builder.setDeveloperKey(developerKey.trim());
    }

    const picker = builder.build();
    picker.setVisible(true);
    return picker;
  } catch (err) {
    console.error("[GOOGLE PICKER ERROR]", err);
    if (onError) {
      onError(err);
    } else {
      throw err;
    }
  }
}

