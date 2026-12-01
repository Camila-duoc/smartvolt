package cl.smartvolt.asistencia.ui.theme

import android.app.Activity
import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat

private val EsquemaColorOscuro = darkColorScheme(
    primary = BotonOscuro,
    onPrimary = TextoBotonOscuro,
    primaryContainer = ContenedorPrimarioOscuro,
    onPrimaryContainer = TextoOscuro,
    secondary = BotonTextoOscuro,
    onSecondary = TextoBotonOscuro,
    secondaryContainer = SuperficieVarianteOscura,
    onSecondaryContainer = TextoOscuro,
    tertiary = BotonTextoOscuro,
    onTertiary = TextoBotonOscuro,
    background = FondoOscuro,
    onBackground = TextoOscuro,
    surface = TarjetaOscura,
    onSurface = TextoOscuro,
    surfaceVariant = SuperficieVarianteOscura,
    onSurfaceVariant = BotonTextoSecundarioOscuro,
    outline = BordeTarjetaOscuro,
    outlineVariant = BordeTarjetaOscuro,
    error = ColorError,
    onError = Color.White,
)

private val EsquemaColorClaro = lightColorScheme(
    primary = BotonClaro,
    onPrimary = Color.White,
    primaryContainer = ContenedorPrimarioClaro,
    onPrimaryContainer = TextoClaro,
    secondary = BotonTextoClaro,
    onSecondary = Color.White,
    secondaryContainer = SuperficieVarianteClara,
    onSecondaryContainer = TextoClaro,
    tertiary = BotonTextoClaro,
    onTertiary = Color.White,
    background = FondoClaro,
    onBackground = TextoClaro,
    surface = CasillaClara,
    onSurface = TextoClaro,
    surfaceVariant = SuperficieVarianteClara,
    onSurfaceVariant = TextoSecundarioClaro,
    outline = BordeTarjetaClaro,
    outlineVariant = BordeTarjetaClaro,
    error = ColorError,
    onError = Color.White,
)

/** Formas redondeadas compartidas. */
private val SmartVoltShapes = Shapes(
    extraSmall = RoundedCornerShape(4.dp),
    small = RoundedCornerShape(8.dp),
    medium = RoundedCornerShape(12.dp),
    large = RoundedCornerShape(20.dp),
    extraLarge = RoundedCornerShape(28.dp),
)

@Composable
fun SmartVoltTheme(
    darkTheme: Boolean = isSystemInDarkTheme(), // Cambia solo entre Claro/Oscuro según el teléfono
    dynamicColor: Boolean = false,             // Pon true si quieres los tonos del wallpaper del celular (Android 12+)
    content: @Composable () -> Unit
) {
    val colorScheme = when {
        dynamicColor && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> {
            val context = LocalContext.current
            if (darkTheme) dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
        }
        darkTheme -> EsquemaColorOscuro
        else -> EsquemaColorClaro
    }

    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as Activity).window
            window.statusBarColor = Color.Transparent.toArgb()
            window.navigationBarColor = Color.Transparent.toArgb()
            WindowCompat.getInsetsController(window, view).apply {
                isAppearanceLightStatusBars = !darkTheme
                isAppearanceLightNavigationBars = !darkTheme
            }
        }
    }

    MaterialTheme(
        colorScheme = colorScheme,
        typography = Typography,
        shapes = SmartVoltShapes,
        content = content
    )
}