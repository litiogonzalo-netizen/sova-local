/**
 * Esqueleto de referencia — NO compila dentro de Replit/Expo Go.
 *
 * Este archivo documenta la forma real que debe tener el
 * AccessibilityService de Android para automatización completa de apps de
 * terceros. Debe copiarse a un proyecto nativo de Android (generado, por
 * ejemplo, con `npx expo prebuild` fuera de Replit) y compilarse con
 * Android Studio / tu propia cuenta de EAS.
 *
 * Flujo:
 * 1. El sistema operativo entrega eventos de accesibilidad (pantalla
 *    cambió, se abrió una app, etc.) a onAccessibilityEvent.
 * 2. Se serializa el árbol de nodos visibles (texto, id, [x,y],
 *    clickable=true/false) a texto plano.
 * 3. Ese texto + la instrucción del usuario se envían al modelo local
 *    (cargado vía JNI desde LlamaBridge, ver native-scaffold/README.md).
 * 4. El modelo responde con UN comando (CLICK/TEXT/SCROLL/WAIT/HOME/
 *    TASK_FINISHED). Este servicio lo ejecuta con dispatchGesture /
 *    performAction y espera el siguiente turno.
 */

package com.sova.local.accessibility

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

class SovaAccessibilityService : AccessibilityService() {

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        val root = rootInActiveWindow ?: return
        val screenDump = dumpNodes(root)
        // TODO: enviar screenDump + instrucción pendiente a LlamaBridge.infer(...)
        // val command = LlamaBridge.infer(screenDump, currentGoal)
        // executeCommand(command)
    }

    private fun dumpNodes(node: AccessibilityNodeInfo, depth: Int = 0): String {
        val bounds = android.graphics.Rect()
        node.getBoundsInScreen(bounds)
        val line = "${"  ".repeat(depth)}text=\"${node.text}\" id=${node.viewIdResourceName} " +
            "bounds=[${bounds.centerX()},${bounds.centerY()}] clickable=${node.isClickable}\n"
        val children = (0 until node.childCount).mapNotNull { node.getChild(it) }
        return line + children.joinToString("") { dumpNodes(it, depth + 1) }
    }

    /** Interpreta y ejecuta un comando textual emitido por el modelo local. */
    private fun executeCommand(command: String) {
        when {
            command.startsWith("CLICK:") -> {
                val (x, y) = parseXY(command)
                tapAt(x, y)
            }
            command.startsWith("TEXT:") -> {
                // TODO: localizar el nodo por id/coordenadas y usar
                // ACTION_SET_TEXT para escribir el texto indicado.
            }
            command.startsWith("SCROLL:") -> {
                // TODO: performGlobalAction o dispatchGesture con un swipe
                // en la dirección indicada.
            }
            command.startsWith("WAIT:") -> {
                // TODO: Thread.sleep(ms) o postDelayed antes del próximo turno.
            }
            command == "HOME" -> performGlobalAction(GLOBAL_ACTION_HOME)
            command == "TASK_FINISHED" -> {
                // TODO: notificar a la app que la meta se cumplió.
            }
        }
    }

    private fun parseXY(command: String): Pair<Float, Float> {
        val inside = command.substringAfter("[").substringBefore("]")
        val (x, y) = inside.split(",")
        return x.trim().toFloat() to y.trim().toFloat()
    }

    private fun tapAt(x: Float, y: Float) {
        val path = Path().apply { moveTo(x, y) }
        val gesture = GestureDescription.Builder()
            .addStroke(GestureDescription.StrokeDescription(path, 0, 80))
            .build()
        dispatchGesture(gesture, null, null)
    }

    override fun onInterrupt() {}
}
