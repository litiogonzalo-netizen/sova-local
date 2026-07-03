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
