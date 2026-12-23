package com.margelo.nitro.nitrodynamicappicon

import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.ProcessLifecycleOwner
import com.margelo.nitroui.runtime.NitroActivity
import com.margelo.nitroui.runtime.NitroActivityInitializer

/**
 * Finds the launcher icons of the host Activity and applies deferred icon changes once the app is in the background.
 *
 * Icon names follow the convention of the JS API: `null` is the default icon.
 */
object DynamicAppIconModule : NitroActivityInitializer {
  private const val TAG = "DynamicAppIcon"
  private const val PREFERENCES_NAME = "nitro.dynamicAppIcon"
  private const val KEY_HAS_PENDING_CHANGE = "hasPendingChange"
  private const val KEY_PENDING_ICON_NAME = "pendingIconName"

  private sealed interface PendingChange {
    data object None : PendingChange

    /** Switches to [iconName], or resets to the default icon if it is `null`. */
    data class SwitchTo(val iconName: String?) : PendingChange
  }

  /** The icons of the host Activity, or `null` before the first [NitroActivity] is created. */
  @Volatile
  internal var launcherIcons: LauncherIcons? = null
    private set

  // JS requests changes on its own thread, while the process lifecycle flushes them on the main thread.
  // The lock also keeps the package manager updates in the order they were requested.
  private val lock = Any()
  private var pendingChange: PendingChange = PendingChange.None

  // An Activity that is being created is about to start, so the app counts as in the foreground until
  // the process lifecycle reports a stop.
  private var isInBackground = false

  /** Stores the pending change so it survives the end of the process. `null` until it has been restored. */
  private var preferences: SharedPreferences? = null

  // Only accessed on the main thread.
  private var isObservingProcess = false

  /** Runs on the main thread for each new Activity, before it starts or reattaches JavaScript. */
  override fun onCreate(activity: NitroActivity) {
    bindLauncherIcons(activity)
    restorePendingChange(activity.applicationContext)
    observeProcess()
  }

  /**
   * Uses the icons of [activity], unless an earlier Activity already provided a valid set.
   *
   * A deep link can open an Activity without launcher aliases first, so the host is only final once its icons are valid.
   */
  private fun bindLauncherIcons(activity: NitroActivity) {
    val current = launcherIcons
    if (current != null && current.isSupported()) return
    // `activity.componentName` is the alias if the app was launched from its icon, so use the class instead.
    val candidate = LauncherIcons(activity.applicationContext, activity.javaClass.name)
    if (current == null || candidate.isSupported()) launcherIcons = candidate
  }

  /**
   * Restores a change that was still pending when the process last ended, once the icons are valid.
   *
   * It stays pending and is applied the next time the app moves to the background.
   */
  private fun restorePendingChange(context: Context) {
    synchronized(lock) {
      if (preferences != null) return
      val icons = launcherIcons?.takeIf { it.isSupported() } ?: return
      val stored = context.getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)
      preferences = stored
      if (!stored.getBoolean(KEY_HAS_PENDING_CHANGE, false)) return
      val iconName = stored.getString(KEY_PENDING_ICON_NAME, null)
      // An app update can remove the icon, and the change may already be applied if clearing it was not saved.
      val isValid = iconName == null || iconName in icons.getAlternateIcons()
      if (isValid && !icons.isOnlyActiveIcon(iconName)) {
        pendingChange = PendingChange.SwitchTo(iconName)
      } else {
        stored.edit().clear().apply()
      }
    }
  }

  /**
   * Replaces the pending change and stores it. Must be called with [lock] held.
   *
   * [synchronously] waits for the write to reach the disk, which must not happen on the main thread.
   */
  private fun setPendingChange(change: PendingChange, synchronously: Boolean) {
    if (change == pendingChange) return
    pendingChange = change
    val editor = preferences?.edit() ?: return
    when (change) {
      PendingChange.None -> editor.clear()
      is PendingChange.SwitchTo -> {
        editor.putBoolean(KEY_HAS_PENDING_CHANGE, true)
        if (change.iconName == null) {
          editor.remove(KEY_PENDING_ICON_NAME)
        } else {
          editor.putString(KEY_PENDING_ICON_NAME, change.iconName)
        }
      }
    }
    if (synchronously) editor.commit() else editor.apply()
  }

  private fun observeProcess() {
    if (isObservingProcess) return
    isObservingProcess = true
    // The process lifecycle combines every Activity, including those started before this one, and ignores
    // the stop and restart of a configuration change. A new observer is brought up to the current state,
    // so it reports a start right away if the app is already in the foreground.
    ProcessLifecycleOwner.get().lifecycle.addObserver(ProcessObserver)
  }

  internal fun requireLauncherIcons(): LauncherIcons {
    return checkNotNull(launcherIcons) {
      "DynamicAppIcon is not initialized. Host the app in a NitroActivity, or run `nitro-ui prepare` and rebuild the app."
    }
  }

  /** Returns the icon a pending change switches to, or the active icon if no change is pending. */
  fun getCurrentIcon(): String? {
    val icons = requireLauncherIcons()
    synchronized(lock) {
      return when (val change = pendingChange) {
        is PendingChange.SwitchTo -> change.iconName
        PendingChange.None -> icons.getActiveIcon()
      }
    }
  }

  /**
   * Switches to [iconName], replacing any pending change.
   *
   * The change waits until the app moves to the background, unless [applyImmediately] is `true` or the
   * app is already there. A waiting change is stored, so it is still applied if the process ends first.
   */
  fun requestIcon(iconName: String?, applyImmediately: Boolean) {
    val icons = requireLauncherIcons()
    synchronized(lock) {
      val isActive = icons.isOnlyActiveIcon(iconName)
      val applyNow = applyImmediately || isInBackground
      val change = if (isActive || applyNow) PendingChange.None else PendingChange.SwitchTo(iconName)
      // JS calls this on its own thread, so the write can finish before the Promise resolves.
      setPendingChange(change, synchronously = true)
      if (!isActive && applyNow) icons.apply(iconName)
    }
  }

  private fun onForeground() {
    synchronized(lock) { isInBackground = false }
  }

  private fun onBackground() {
    val icons = requireLauncherIcons()
    synchronized(lock) {
      isInBackground = true
      val change = pendingChange
      if (change !is PendingChange.SwitchTo) return
      setPendingChange(PendingChange.None, synchronously = false)
      try {
        if (!icons.isOnlyActiveIcon(change.iconName)) icons.apply(change.iconName)
      } catch (e: RuntimeException) {
        // The Promise already resolved when the change was scheduled, and throwing here would crash the app.
        Log.e(TAG, "Failed to apply the deferred app icon change to ${change.iconName ?: "the default icon"}.", e)
      }
    }
  }

  private object ProcessObserver : DefaultLifecycleObserver {
    override fun onStart(owner: LifecycleOwner) = onForeground()

    override fun onStop(owner: LifecycleOwner) = onBackground()
  }
}
