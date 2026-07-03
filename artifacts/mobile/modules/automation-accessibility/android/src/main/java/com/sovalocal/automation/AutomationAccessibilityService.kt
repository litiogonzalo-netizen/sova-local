package com.sovalocal.automation

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.AccessibilityServiceInfo
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.graphics.Rect
import android.os.Bundle
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import org.json.JSONArray
import org.json.JSONObject

/**
 * Real Android AccessibilityService: this is what actually lets Sova Local
 * read any app's screen and tap/type/swipe/scroll like a physical user,
 * exactly like https://sova.ayconic.io/ does. It only runs once this app is
 * compiled into a native APK/AAB (outside Replit) and the user manually
 * enables it under Ajustes → Accesibilidad → Sova Local.
 */
class AutomationAccessibilityService : AccessibilityService() {

  companion object {
    @Volatile
    var instance: AutomationAccessibilityService? = null

    /** Wired up by AutomationModule so the service can emit events back to JS. */
    @Volatile
    var eventSink: ((String, Map<String, Any?>) -> Unit)? = null

    /**
     * Emergency stop: true for a short window right after we detect a real
     * human touching the screen themselves (TYPE_TOUCH_INTERACTION_START).
     * The JS automation loop polls this every step and halts immediately —
     * Sova Local never keeps tapping over a person who took the phone back.
     */
    @Volatile
    var pausedByUserTouch: Boolean = false
  }

  override fun onServiceConnected() {
    super.onServiceConnected()
    instance = this
    serviceInfo = AccessibilityServiceInfo().apply {
      eventTypes = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED or
        AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED or
        AccessibilityEvent.TYPE_VIEW_FOCUSED or
        AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED or
        AccessibilityEvent.TYPE_TOUCH_INTERACTION_START or
        AccessibilityEvent.TYPE_TOUCH_INTERACTION_END
      feedbackType = AccessibilityServiceInfo.FEEDBACK_GENERIC
      flags = AccessibilityServiceInfo.FLAG_INCLUDE_NOT_IMPORTANT_VIEWS or
        AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS or
        AccessibilityServiceInfo.FLAG_REQUEST_TOUCH_EXPLORATION_MODE
      notificationTimeout = 150
    }
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event == null) return
    when (event.eventType) {
      AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED -> {
        eventSink?.invoke(
          "onScreenState",
          mapOf(
            "packageName" to event.packageName?.toString(),
            "className" to event.className?.toString(),
          ),
        )
      }
      AccessibilityEvent.TYPE_TOUCH_INTERACTION_START -> {
        // A real finger just touched the glass — this is NOT a gesture we
        // dispatched ourselves (dispatchGesture doesn't raise this event),
        // so treat it as the user taking manual control back.
        pausedByUserTouch = true
        eventSink?.invoke("onUserTouch", mapOf("paused" to true))
      }
    }
  }

  override fun onInterrupt() {}

  override fun onDestroy() {
    super.onDestroy()
    if (instance === this) instance = null
  }

  /** Serializes the currently visible, USEFUL node tree into a compact JSON array. */
  fun buildScreenSnapshotJson(): String {
    val root = rootInActiveWindow ?: return "[]"
    val nodes = JSONArray()
    collectNodes(root, nodes, depth = 0)
    return nodes.toString()
  }

  private fun collectNodes(node: AccessibilityNodeInfo, out: JSONArray, depth: Int) {
    if (depth > 40 || out.length() > 400) return
    val hasText = !node.text.isNullOrBlank()
    val hasDesc = !node.contentDescription.isNullOrBlank()
    val isUseful = node.isClickable || node.isEditable || node.isScrollable || hasText || hasDesc
    if (isUseful) {
      val bounds = Rect()
      node.getBoundsInScreen(bounds)
      val obj = JSONObject()
      obj.put("text", node.text?.toString() ?: "")
      obj.put("desc", node.contentDescription?.toString() ?: "")
      obj.put("id", node.viewIdResourceName ?: "")
      obj.put("className", node.className?.toString() ?: "")
      obj.put("clickable", node.isClickable)
      obj.put("editable", node.isEditable)
      obj.put("scrollable", node.isScrollable)
      obj.put("x", bounds.centerX())
      obj.put("y", bounds.centerY())
      out.put(obj)
    }
    for (i in 0 until node.childCount) {
      val child = node.getChild(i) ?: continue
      collectNodes(child, out, depth + 1)
    }
  }

  /** Executes one structured JSON command coming from the JS/local-model layer. Returns success. */
  fun executeCommandFromJs(commandJson: String): Boolean {
    return try {
      val cmd = JSONObject(commandJson)
      when (cmd.optString("type")) {
        "CLICK_TEXT" -> clickByText(cmd.optString("value"))
        "CLICK_XY" -> {
          tapAt(cmd.optDouble("x").toFloat(), cmd.optDouble("y").toFloat())
          true
        }
        "TYPE" -> typeIntoFocused(cmd.optString("value"))
        "TYPE_AND_SUBMIT" -> typeAndSubmit(cmd.optString("value"))
        "SCROLL" -> scroll(cmd.optString("direction", "DOWN"))
        "SWIPE" -> {
          swipe(
            cmd.optDouble("x1").toFloat(),
            cmd.optDouble("y1").toFloat(),
            cmd.optDouble("x2").toFloat(),
            cmd.optDouble("y2").toFloat(),
            cmd.optLong("durationMs", 300L),
          )
          true
        }
        "SWIPE_DIRECTION" -> swipeDirection(cmd.optString("direction", "UP"))
        "BACK" -> performGlobalAction(GLOBAL_ACTION_BACK)
        "HOME" -> performGlobalAction(GLOBAL_ACTION_HOME)
        "RECENTS" -> performGlobalAction(GLOBAL_ACTION_RECENTS)
        else -> false
      }
    } catch (e: Exception) {
      false
    }
  }

  private fun clickableAncestor(node: AccessibilityNodeInfo): AccessibilityNodeInfo? {
    var current: AccessibilityNodeInfo? = node
    var depth = 0
    while (current != null && depth < 10) {
      if (current.isClickable) return current
      current = current.parent
      depth++
    }
    return null
  }

  private fun clickByText(text: String): Boolean {
    if (text.isBlank()) return false
    val root = rootInActiveWindow ?: return false
    val target = root.findAccessibilityNodeInfosByText(text).firstOrNull() ?: return false
    val clickable = if (target.isClickable) target else clickableAncestor(target)
    if (clickable != null) {
      return clickable.performAction(AccessibilityNodeInfo.ACTION_CLICK)
    }
    val bounds = Rect()
    target.getBoundsInScreen(bounds)
    tapAt(bounds.centerX().toFloat(), bounds.centerY().toFloat())
    return true
  }

  private fun typeIntoFocused(text: String): Boolean {
    val root = rootInActiveWindow ?: return false
    val focused = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT) ?: return false
    val args = Bundle()
    args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text)
    return focused.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
  }

  private val SUBMIT_LABELS = listOf(
    "enviar", "send", "submit", "buscar", "search", "confirmar", "ok", "aceptar", "listo", "go",
  )

  /**
   * Types into the focused field, then looks for a nearby submit-like
   * clickable node ("Enviar", "Buscar", "Confirmar"...) and taps it — the
   * WRITE step of the rigid action schema is "fill the field AND submit",
   * not just filling it.
   */
  private fun typeAndSubmit(text: String): Boolean {
    val typed = typeIntoFocused(text)
    val root = rootInActiveWindow ?: return typed
    val submitNode = findSubmitNode(root, depth = 0)
    if (submitNode != null) {
      val clickable = if (submitNode.isClickable) submitNode else clickableAncestor(submitNode)
      clickable?.performAction(AccessibilityNodeInfo.ACTION_CLICK)
    }
    return typed
  }

  private fun findSubmitNode(node: AccessibilityNodeInfo, depth: Int): AccessibilityNodeInfo? {
    if (depth > 40) return null
    val label = ((node.text?.toString() ?: "") + " " + (node.contentDescription?.toString() ?: "")).lowercase()
    if (node.isClickable && SUBMIT_LABELS.any { label.contains(it) }) return node
    for (i in 0 until node.childCount) {
      val child = node.getChild(i) ?: continue
      val found = findSubmitNode(child, depth + 1)
      if (found != null) return found
    }
    return null
  }

  /** Full-screen directional swipe gesture (UP/DOWN/LEFT/RIGHT), independent of scroll(). */
  private fun swipeDirection(direction: String): Boolean {
    val displayMetrics = resources.displayMetrics
    val w = displayMetrics.widthPixels.toFloat()
    val h = displayMetrics.heightPixels.toFloat()
    val midX = w / 2f
    val midY = h / 2f
    when (direction.uppercase()) {
      "UP" -> swipe(midX, h * 0.75f, midX, h * 0.25f, 300)
      "DOWN" -> swipe(midX, h * 0.25f, midX, h * 0.75f, 300)
      "LEFT" -> swipe(w * 0.8f, midY, w * 0.2f, midY, 300)
      "RIGHT" -> swipe(w * 0.2f, midY, w * 0.8f, midY, 300)
      else -> return false
    }
    return true
  }

  private fun firstScrollable(node: AccessibilityNodeInfo, depth: Int = 0): AccessibilityNodeInfo? {
    if (depth > 30) return null
    if (node.isScrollable) return node
    for (i in 0 until node.childCount) {
      val child = node.getChild(i) ?: continue
      val found = firstScrollable(child, depth + 1)
      if (found != null) return found
    }
    return null
  }

  private fun scroll(direction: String): Boolean {
    val root = rootInActiveWindow ?: return false
    val target = firstScrollable(root)
    if (target != null) {
      val action = if (direction.uppercase() == "UP") {
        AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD
      } else {
        AccessibilityNodeInfo.ACTION_SCROLL_FORWARD
      }
      if (target.performAction(action)) return true
    }
    val displayMetrics = resources.displayMetrics
    val midX = displayMetrics.widthPixels / 2f
    val topY = displayMetrics.heightPixels * 0.75f
    val bottomY = displayMetrics.heightPixels * 0.25f
    return if (direction.uppercase() == "UP") {
      swipe(midX, bottomY, midX, topY, 300)
      true
    } else {
      swipe(midX, topY, midX, bottomY, 300)
      true
    }
  }

  private fun tapAt(x: Float, y: Float) {
    val path = Path().apply { moveTo(x, y) }
    val gesture = GestureDescription.Builder()
      .addStroke(GestureDescription.StrokeDescription(path, 0, 80))
      .build()
    dispatchGesture(gesture, null, null)
  }

  private fun swipe(x1: Float, y1: Float, x2: Float, y2: Float, durationMs: Long) {
    val path = Path().apply {
      moveTo(x1, y1)
      lineTo(x2, y2)
    }
    val gesture = GestureDescription.Builder()
      .addStroke(GestureDescription.StrokeDescription(path, 0, durationMs))
      .build()
    dispatchGesture(gesture, null, null)
  }
}
