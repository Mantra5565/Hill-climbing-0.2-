# Throttle Hill — Android APK build

This project is a React + Vite game. It is not a ready-made Android project yet.
The included GitHub Actions workflow builds a debug APK using Capacitor.

## Build using an Android phone (cloud build)

1. Extract this ZIP on your phone.
2. Create a new repository on GitHub.
3. Upload **all files and folders inside this extracted folder** to the repository root.
   Make sure `.github/workflows/build-apk.yml` is included. If your file manager hides
   dot-folders, create `.github/workflows` on GitHub and add `build-apk.yml` there.
4. Open the repository on GitHub.
5. Open the **Actions** tab and enable workflows if GitHub asks.
6. Select **Build Android APK**, tap **Run workflow**, then **Run workflow** again.
7. Wait for the run to finish successfully.
8. Open the completed run, scroll to **Artifacts**, and download `Throttle-Hill-APK`.
9. Extract the downloaded artifact ZIP; it contains `app-debug.apk`.
10. Install the APK on your Android phone. Only install the APK you built from your own repository.

## Notes

- This produces a debug APK for personal testing, not a Play Store release.
- The app uses Capacitor to display the built web game in an Android WebView.
- The original React/TypeScript game source is preserved.
- If the build fails, open the failed GitHub Actions run and share the error log.
