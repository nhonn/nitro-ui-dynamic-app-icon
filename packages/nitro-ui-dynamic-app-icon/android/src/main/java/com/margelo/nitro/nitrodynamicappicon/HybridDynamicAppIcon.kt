package com.margelo.nitro.nitrodynamicappicon

import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.margelo.nitro.core.Promise

@Keep
@DoNotStrip
class HybridDynamicAppIcon : HybridDynamicAppIconSpec() {
  companion object : HybridDynamicAppIconSpec.Companion {
    override val isSupported: Boolean
      get() = DynamicAppIconModule.launcherIcons?.isSupported() == true

    override fun getAvailableIcons(): Array<String> {
      return DynamicAppIconModule.requireLauncherIcons().getAlternateIcons().toTypedArray()
    }

    override fun getCurrentIcon(): String? = DynamicAppIconModule.getCurrentIcon()

    override fun setIcon(name: String, options: SetIconOptions?): Promise<Unit> {
      return requestIcon(name, options)
    }

    override fun resetIcon(options: SetIconOptions?): Promise<Unit> {
      return requestIcon(null, options)
    }

    /** Requests the alternate icon [name], or the default icon if it is `null`. */
    private fun requestIcon(name: String?, options: SetIconOptions?): Promise<Unit> {
      try {
        val icons = DynamicAppIconModule.requireLauncherIcons()
        check(icons.isSupported()) {
          "Changing the app icon is not supported. The AndroidManifest.xml must declare exported launcher activity aliases for the host Activity: exactly one enabled default, and at least one disabled alternate with a unique name."
        }
        if (name != null) {
          val availableIcons = icons.getAlternateIcons()
          require(name in availableIcons) {
            "No alternate icon is named \"$name\". Available icons: ${availableIcons.joinToString()}"
          }
        }
        DynamicAppIconModule.requestIcon(name, applyImmediately = options?.applyImmediately == true)
        return Promise.resolved(Unit)
      } catch (e: Exception) {
        return Promise.rejected(e)
      }
    }
  }
}
