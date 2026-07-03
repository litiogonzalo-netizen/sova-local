package com.sovalocal.automation

import android.content.Intent
import android.provider.Settings
import android.text.TextUtils
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Expo Native Module bridge: exposes AutomationAccessibilityService to the
 * JS/React Native layer (see modules/automation-accessibility/index.ts).
 * Autolinked automatically by Expo when this project is prebuilt outside
 * Replit (`npx expo prebuild -p android`).
 */
class AutomationModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AutomationAccessibility")

    Events("onScreenState", "onUserTouch")

    Function("isServiceEnabled") {
      isAccessibilityServiceEnabled()
    }

    Function("isPausedByUserTouch") {
      AutomationAccessibilityService.pausedByUserTouch
    }

    Function("openAccessibilitySettings") {
      val context = appContext.reactContext ?: return@Function
      val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    Function("getScreenSnapshot") {
      AutomationAccessibilityService.instance?.buildScreenSnapshotJson() ?: "[]"
    }

    Function("performCommand") { commandJson: String ->
      AutomationAccessibilityService.instance?.executeCommandFromJs(commandJson) ?: false
    }

    Function("launchApp") { packageName: String ->
      val context = appContext.reactContext
      val launchIntent = context?.packageManager?.getLaunchIntentForPackage(packageName)
      if (context != null && launchIntent != null) {
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(launchIntent)
        true
      } else {
        false
      }
    }

    // Opens the real Play Store listing for the package. Android does not
    // allow any regular (non device-owner) app to silently install
    // another APK — the actual "Instalar" tap has to happen on Play
    // Store's own screen. Once there, if the Accessibility service is
    // enabled, the JS automation loop can locate and tap the "Instalar"
    // button for the user with CLICK_TEXT, the same as a human finger
    // would — this just opens the correct screen for that to happen on.
    Function("openPlayStoreListing") { packageName: String ->
      val context = appContext.reactContext ?: return@Function false
      try {
        val marketIntent = Intent(
          Intent.ACTION_VIEW,
          android.net.Uri.parse("market://details?id=$packageName"),
        )
        marketIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(marketIntent)
        true
      } catch (e: Exception) {
        try {
          val webIntent = Intent(
            Intent.ACTION_VIEW,
            android.net.Uri.parse("https://play.google.com/store/apps/details?id=$packageName"),
          )
          webIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          context.startActivity(webIntent)
          true
        } catch (e2: Exception) {
          false
        }
      }
    }

    // Triggers Android's real, system-owned uninstall confirmation dialog
    // for a package (ACTION_DELETE / ACTION_UNINSTALL_PACKAGE). Android
    // requires that confirmation dialog to exist and cannot be bypassed by
    // any regular app — but once it's on screen, the Accessibility
    // service can tap its "OK"/"Desinstalar" button on the user's behalf,
    // exactly like the rest of the automation loop does for any other
    // system or app dialog.
    Function("requestUninstall") { packageName: String ->
      val context = appContext.reactContext ?: return@Function false
      try {
        val intent = Intent(Intent.ACTION_DELETE, android.net.Uri.parse("package:$packageName"))
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        true
      } catch (e: Exception) {
        false
      }
    }

    // Opens Android's own per-app or top-level storage/app-manager
    // settings screen — used by the Optimización panel for anything that
    // genuinely requires the OS itself (freeing another app's cache/RAM
    // is an OS-level operation no regular app, rooted or not, can do
    // silently — the same is true for a human tapping through Settings).
    Function("openSystemSettings") { screen: String ->
      val context = appContext.reactContext ?: return@Function false
      val action = when (screen) {
        "storage" -> Settings.ACTION_INTERNAL_STORAGE_SETTINGS
        "apps" -> Settings.ACTION_APPLICATION_SETTINGS
        "battery" -> Settings.ACTION_BATTERY_SAVER_SETTINGS
        else -> Settings.ACTION_SETTINGS
      }
      try {
        val intent = Intent(action)
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        true
      } catch (e: Exception) {
        false
      }
    }

    OnCreate {
      AutomationAccessibilityService.eventSink = { name, body -> sendEvent(name, body) }
    }

    OnDestroy {
      AutomationAccessibilityService.eventSink = null
    }
  }

  private fun isAccessibilityServiceEnabled(): Boolean {
    val context = appContext.reactContext ?: return false
    val expected = "${context.packageName}/${AutomationAccessibilityService::class.java.name}"
    val enabled = Settings.Secure.getString(
      context.contentResolver,
      Settings.Secure.ACCESSIBILITY_ENABLED_SERVICES,
    ) ?: return false
    val splitter = TextUtils.SimpleStringSplitter(':')
    splitter.setString(enabled)
    while (splitter.hasNext()) {
      if (splitter.next().equals(expected, ignoreCase = true)) return true
    }
    return false
  }
}
