package com.margelo.nitro.nitrodynamicappicon

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.content.pm.ResolveInfo
import android.os.Build
import androidx.annotation.RequiresApi

/**
 * Reads and switches the launcher icons of [hostActivityClassName].
 *
 * Each icon is an exported launcher `<activity-alias>` that targets the host Activity. The alias that is enabled
 * in the manifest is the default icon, and the disabled ones are its alternates. All other launcher components of
 * the app are left alone.
 */
internal class LauncherIcons(
  private val context: Context,
  private val hostActivityClassName: String,
) {
  private data class LauncherAlias(
    val iconName: String,
    val componentName: ComponentName,
    /** Whether the manifest enables this alias, regardless of its current state. */
    val isDefault: Boolean,
  )

  /** A valid manifest configuration: one default alias, and at least one alternate with a unique name. */
  private data class IconSet(
    val default: LauncherAlias,
    val alternates: List<LauncherAlias>,
  ) {
    val all: List<LauncherAlias>
      get() = listOf(default) + alternates

    /** Returns the alternate alias named [iconName], or the default alias if it is `null`. */
    fun find(iconName: String?): LauncherAlias? {
      if (iconName == null) return default
      return alternates.firstOrNull { it.iconName == iconName }
    }
  }

  private val packageManager: PackageManager
    get() = context.packageManager

  /** The icons declared in the manifest, or `null` if the configuration is not valid. The manifest never changes at runtime. */
  private val iconSet: IconSet? by lazy { findIconSet() }

  /** Whether the manifest declares a valid set of icons. */
  fun isSupported(): Boolean = iconSet != null

  /** Returns the sorted names of all alternate icons, or an empty list if icons are not supported. */
  fun getAlternateIcons(): List<String> {
    val icons = iconSet ?: return emptyList()
    return icons.alternates.map { it.iconName }.sorted()
  }

  /** Returns the name of the active alternate icon, or `null` if the default icon is active. */
  fun getActiveIcon(): String? {
    val icons = iconSet ?: return null
    if (isEnabled(icons.default)) return null
    return icons.alternates.firstOrNull { isEnabled(it) }?.iconName
  }

  /**
   * Whether [iconName] is active and no other icon is.
   *
   * Before Android 13, an interrupted switch can leave several aliases enabled. [apply] repairs that.
   */
  fun isOnlyActiveIcon(iconName: String?): Boolean {
    val icons = iconSet ?: return false
    val enabled = icons.all.filter { isEnabled(it) }
    return enabled.size == 1 && enabled.first() == icons.find(iconName)
  }

  /** Enables the alias of [iconName], or the default one if it is `null`, and disables all others. */
  fun apply(iconName: String?) {
    val icons = checkNotNull(iconSet) { "The AndroidManifest.xml does not declare a valid set of launcher icons." }
    val target = requireNotNull(icons.find(iconName)) { "No alternate icon is named \"$iconName\"." }
    val others = icons.all.filter { it != target }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      val enableTarget = enabledSetting(target, PackageManager.COMPONENT_ENABLED_STATE_ENABLED)
      val disableOthers = others.map { enabledSetting(it, PackageManager.COMPONENT_ENABLED_STATE_DISABLED) }
      packageManager.setComponentEnabledSettings(listOf(enableTarget) + disableOthers)
      return
    }
    // Enable the target first, so the app never has zero launcher entries.
    packageManager.setComponentEnabledSetting(
      target.componentName,
      PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
      PackageManager.DONT_KILL_APP,
    )
    for (other in others) {
      packageManager.setComponentEnabledSetting(
        other.componentName,
        PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
        PackageManager.DONT_KILL_APP,
      )
    }
  }

  @RequiresApi(Build.VERSION_CODES.TIRAMISU)
  private fun enabledSetting(alias: LauncherAlias, state: Int): PackageManager.ComponentEnabledSetting {
    return PackageManager.ComponentEnabledSetting(alias.componentName, state, PackageManager.DONT_KILL_APP)
  }

  private fun isEnabled(alias: LauncherAlias): Boolean {
    return when (packageManager.getComponentEnabledSetting(alias.componentName)) {
      PackageManager.COMPONENT_ENABLED_STATE_ENABLED -> true
      PackageManager.COMPONENT_ENABLED_STATE_DEFAULT -> alias.isDefault
      else -> false
    }
  }

  private fun findIconSet(): IconSet? {
    val (defaults, alternates) = findAliases().partition { it.isDefault }
    val default = defaults.singleOrNull() ?: return null
    val hasUniqueNames = alternates.distinctBy { it.iconName }.size == alternates.size
    if (alternates.isEmpty() || !hasUniqueNames) return null
    return IconSet(default, alternates)
  }

  private fun findAliases(): List<LauncherAlias> {
    val activities = queryLauncherActivities().map { it.activityInfo }
    val hostAliases = activities.filter { it.exported && targetsHostActivity(it) }
    // An alias can match more than once if it declares several launcher intent filters.
    return hostAliases.distinctBy { it.name }.map {
      LauncherAlias(
        iconName = resolveIconName(it),
        componentName = ComponentName(it.packageName, it.name),
        isDefault = it.enabled,
      )
    }
  }

  /** `targetActivity` is only set on an alias. Android expands it to a full class name when it parses the manifest. */
  private fun targetsHostActivity(activity: ActivityInfo): Boolean {
    val target = activity.targetActivity ?: return false
    val className = if (target.startsWith('.')) activity.packageName + target else target
    return className == hostActivityClassName
  }

  private fun queryLauncherActivities(): List<ResolveInfo> {
    val intent = Intent(Intent.ACTION_MAIN)
      .addCategory(Intent.CATEGORY_LAUNCHER)
      .setPackage(context.packageName)
    val flags = PackageManager.MATCH_DISABLED_COMPONENTS or PackageManager.GET_META_DATA
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      return packageManager.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(flags.toLong()))
    }
    @Suppress("DEPRECATION")
    return packageManager.queryIntentActivities(intent, flags)
  }

  private fun resolveIconName(activity: ActivityInfo): String {
    val declaredName = activity.metaData?.getString(NAME_META_DATA)
    if (!declaredName.isNullOrBlank()) return declaredName
    return activity.name.substringAfterLast('.')
  }

  private companion object {
    const val NAME_META_DATA = "nitro.dynamicAppIcon.name"
  }
}
