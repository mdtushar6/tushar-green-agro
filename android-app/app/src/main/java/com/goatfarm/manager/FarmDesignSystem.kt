package com.goatfarm.manager

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlin.math.roundToInt

object FarmPalette {
    // Light
    val Background = Color(0xFFF5F8F7)
    val Surface = Color(0xFFFFFFFF)
    val SurfaceVariant = Color(0xFFECF3F0)
    val Primary = Color(0xFF075E45)
    val PrimaryDark = Color(0xFF00695C)
    val Secondary = Color(0xFF10B981)
    val PrimaryContainer = Color(0xFFD1FAE5)
    val OnPrimaryContainer = Color(0xFF064E3B)
    val Outline = Color(0xFFD3E1DC)
    val OutlineVariant = Color(0xFFE2ECE8)
    val Ink = Color(0xFF0F1F1B)
    val Muted = Color(0xFF5E716B)

    // Dark (Deep Teal Charcoal)
    val DarkBackground = Color(0xFF0D1B24)
    val DarkSurface = Color(0xFF132631)
    val DarkSurfaceVariant = Color(0xFF1A3341)
    val DarkPrimary = Color(0xFF22C55E)
    val DarkOnPrimary = Color(0xFF042F1E)
    val DarkPrimaryContainer = Color(0xFF075E45)
    val DarkOnPrimaryContainer = Color(0xFFD1FAE5)
    val DarkOutline = Color(0xFF264454)
    val DarkOutlineVariant = Color(0xFF1E3745)
    val DarkInk = Color(0xFFE6F1EE)
    val DarkMuted = Color(0xFF94A3B8)

    // Accents
    val TealHero = Color(0xFF00695C)
    val GoldCta = Color(0xFFD4A534)
    val GoldInk = Color(0xFF17251B)
    val Success = Color(0xFF16A34A)
    val SuccessSoft = Color(0xFF4ADE80)
    val Warning = Color(0xFFF59E0B)
    val WarningDeep = Color(0xFFD97706)
    val Error = Color(0xFFDC2626)
    val ErrorSoft = Color(0xFFF87171)
    val ErrorContainer = Color(0xFFFEE2E2)
    val DarkErrorContainer = Color(0xFF451A1A)

    // Dark-mode-safe advisory & badge surfaces
    val LightWarningBg = Color(0xFFFFFBEB)
    val LightWarningBorder = Color(0xFFFDE68A)
    val LightWarningInk = Color(0xFF78350F)
    val DarkWarningBg = Color(0xFF33260F)
    val DarkWarningBorder = Color(0xFF6B4E16)
    val DarkWarningInk = Color(0xFFFDE68A)

    val ChartSlices = listOf(
        Color(0xFF075E45),
        Color(0xFFD4A534),
        Color(0xFF00695C),
        Color(0xFF0284C7),
        Color(0xFF7C3AED)
    )
}

object FarmSpacing {
    val xs = 4.dp
    val sm = 8.dp
    val md = 12.dp
    val lg = 16.dp
    val xl = 20.dp
    val xxl = 24.dp
}

object FarmRadius {
    val sm = 10.dp
    val md = 12.dp
    val lg = 16.dp
    val card = 18.dp
    val sheet = 24.dp
    val hero = 24.dp
}

val FarmLightColorScheme = lightColorScheme(
    primary = FarmPalette.Primary,
    onPrimary = Color.White,
    primaryContainer = FarmPalette.PrimaryContainer,
    onPrimaryContainer = FarmPalette.OnPrimaryContainer,
    secondary = FarmPalette.Secondary,
    onSecondary = Color(0xFF052E16),
    secondaryContainer = Color(0xFFCCFBF1),
    onSecondaryContainer = FarmPalette.TealHero,
    tertiary = FarmPalette.GoldCta,
    onTertiary = FarmPalette.GoldInk,
    background = FarmPalette.Background,
    onBackground = FarmPalette.Ink,
    surface = FarmPalette.Surface,
    onSurface = FarmPalette.Ink,
    surfaceVariant = FarmPalette.SurfaceVariant,
    onSurfaceVariant = FarmPalette.Muted,
    surfaceContainerLow = FarmPalette.Surface,
    surfaceContainer = FarmPalette.Background,
    surfaceContainerHigh = FarmPalette.SurfaceVariant,
    outline = FarmPalette.Outline,
    outlineVariant = FarmPalette.OutlineVariant,
    error = FarmPalette.Error,
    onError = Color.White,
    errorContainer = FarmPalette.ErrorContainer,
    onErrorContainer = Color(0xFF991B1B)
)

val FarmDarkColorScheme = darkColorScheme(
    primary = FarmPalette.DarkPrimary,
    onPrimary = FarmPalette.DarkOnPrimary,
    primaryContainer = FarmPalette.DarkPrimaryContainer,
    onPrimaryContainer = FarmPalette.DarkOnPrimaryContainer,
    secondary = Color(0xFF4ADE80),
    onSecondary = FarmPalette.DarkOnPrimary,
    secondaryContainer = Color(0xFF134E4A),
    onSecondaryContainer = Color(0xFFCCFBF1),
    tertiary = FarmPalette.GoldCta,
    onTertiary = FarmPalette.GoldInk,
    background = FarmPalette.DarkBackground,
    onBackground = FarmPalette.DarkInk,
    surface = FarmPalette.DarkSurface,
    onSurface = FarmPalette.DarkInk,
    surfaceVariant = FarmPalette.DarkSurfaceVariant,
    onSurfaceVariant = FarmPalette.DarkMuted,
    surfaceContainerLow = FarmPalette.DarkSurface,
    surfaceContainer = FarmPalette.DarkBackground,
    surfaceContainerHigh = FarmPalette.DarkSurfaceVariant,
    outline = FarmPalette.DarkOutline,
    outlineVariant = FarmPalette.DarkOutlineVariant,
    error = FarmPalette.ErrorSoft,
    onError = Color(0xFF450A0A),
    errorContainer = FarmPalette.DarkErrorContainer,
    onErrorContainer = Color(0xFFFECACA)
)

val FarmTypography = Typography(
    headlineLarge = TextStyle(fontSize = 28.sp, lineHeight = 34.sp, fontWeight = FontWeight.ExtraBold),
    headlineMedium = TextStyle(fontSize = 22.sp, lineHeight = 28.sp, fontWeight = FontWeight.ExtraBold),
    titleLarge = TextStyle(fontSize = 19.sp, lineHeight = 25.sp, fontWeight = FontWeight.Bold),
    titleMedium = TextStyle(fontSize = 15.5.sp, lineHeight = 21.sp, fontWeight = FontWeight.Bold),
    titleSmall = TextStyle(fontSize = 13.5.sp, lineHeight = 18.sp, fontWeight = FontWeight.SemiBold),
    bodyLarge = TextStyle(fontSize = 15.sp, lineHeight = 21.sp, fontWeight = FontWeight.Normal),
    bodyMedium = TextStyle(fontSize = 13.5.sp, lineHeight = 19.sp, fontWeight = FontWeight.Normal),
    bodySmall = TextStyle(fontSize = 12.sp, lineHeight = 17.sp, fontWeight = FontWeight.Normal),
    labelLarge = TextStyle(fontSize = 13.sp, lineHeight = 17.sp, fontWeight = FontWeight.SemiBold),
    labelMedium = TextStyle(fontSize = 11.5.sp, lineHeight = 15.sp, fontWeight = FontWeight.Medium),
    labelSmall = TextStyle(fontSize = 10.5.sp, lineHeight = 14.sp, fontWeight = FontWeight.Medium)
)

private val LocalFarmDarkTheme = compositionLocalOf { false }

@Composable
fun isFarmDarkTheme(): Boolean = LocalFarmDarkTheme.current

@Composable
fun FarmTheme(
    darkTheme: Boolean,
    content: @Composable () -> Unit
) {
    CompositionLocalProvider(LocalFarmDarkTheme provides darkTheme) {
        MaterialTheme(
            colorScheme = if (darkTheme) FarmDarkColorScheme else FarmLightColorScheme,
            typography = FarmTypography,
            content = content
        )
    }
}

@Composable
fun FarmCard(
    modifier: Modifier = Modifier,
    radius: Dp = FarmRadius.card,
    containerColor: Color = MaterialTheme.colorScheme.surface,
    borderColor: Color = MaterialTheme.colorScheme.outline,
    contentPadding: PaddingValues = PaddingValues(FarmSpacing.lg),
    content: @Composable ColumnScope.() -> Unit
) {
    Card(
        modifier = modifier,
        shape = RoundedCornerShape(radius),
        colors = CardDefaults.cardColors(containerColor = containerColor),
        border = BorderStroke(1.dp, borderColor),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(modifier = Modifier.padding(contentPadding), content = content)
    }
}

@Composable
fun FarmHeaderIconButton(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    tint: Color = MaterialTheme.colorScheme.onSurface,
    containerColor: Color = MaterialTheme.colorScheme.surface,
    showDot: Boolean = false
) {
    Box(
        modifier = modifier
            .size(34.dp)
            .clip(RoundedCornerShape(10.dp))
            .background(containerColor)
            .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(10.dp))
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(icon, contentDescription = contentDescription, tint = tint, modifier = Modifier.size(18.dp))
        if (showDot) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(5.dp)
                    .size(7.dp)
                    .clip(CircleShape)
                    .background(FarmPalette.Error)
            )
        }
    }
}

@Composable
fun FarmSplashScreen(
    visible: Boolean,
    isBengali: Boolean = true,
    onSkip: () -> Unit = {}
) {
    AnimatedVisibility(
        visible = visible,
        enter = fadeIn(animationSpec = tween(220)),
        exit = fadeOut(animationSpec = tween(320))
    ) {
        var logoReady by remember { mutableStateOf(false) }
        var textReady by remember { mutableStateOf(false) }
        LaunchedEffect(visible) {
            if (visible) {
                logoReady = false
                textReady = false
                logoReady = true
                kotlinx.coroutines.delay(260)
                textReady = true
            }
        }

        val emblemScale by animateFloatAsState(
            targetValue = if (logoReady) 1f else 0.78f,
            animationSpec = tween(durationMillis = 620, easing = FastOutSlowInEasing),
            label = "tgaSplashEmblemScale"
        )
        val emblemAlpha by animateFloatAsState(
            targetValue = if (logoReady) 1f else 0f,
            animationSpec = tween(durationMillis = 480, easing = FastOutSlowInEasing),
            label = "tgaSplashEmblemAlpha"
        )
        val textAlpha by animateFloatAsState(
            targetValue = if (textReady) 1f else 0f,
            animationSpec = tween(durationMillis = 520, easing = FastOutSlowInEasing),
            label = "tgaSplashTextAlpha"
        )
        val textOffsetY by animateFloatAsState(
            targetValue = if (textReady) 0f else 22f,
            animationSpec = tween(durationMillis = 520, easing = FastOutSlowInEasing),
            label = "tgaSplashTextOffsetY"
        )

        val infinite = rememberInfiniteTransition(label = "tgaSplashLoop")
        val glowPulse by infinite.animateFloat(
            initialValue = 0.22f,
            targetValue = 0.44f,
            animationSpec = infiniteRepeatable(
                animation = tween(durationMillis = 1200, easing = FastOutSlowInEasing),
                repeatMode = RepeatMode.Reverse
            ),
            label = "tgaGlowPulse"
        )
        val spinnerRotation by infinite.animateFloat(
            initialValue = 0f,
            targetValue = 360f,
            animationSpec = infiniteRepeatable(
                animation = tween(durationMillis = 1350, easing = LinearEasing),
                repeatMode = RepeatMode.Restart
            ),
            label = "tgaSpinnerRot"
        )
        val shimmerProgress by infinite.animateFloat(
            initialValue = 0.28f,
            targetValue = 0.94f,
            animationSpec = infiniteRepeatable(
                animation = tween(durationMillis = 1150, easing = FastOutSlowInEasing),
                repeatMode = RepeatMode.Reverse
            ),
            label = "tgaShimmerProgress"
        )

        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.radialGradient(
                        colors = listOf(
                            Color(0xFF00695C),
                            Color(0xFF064E3B),
                            Color(0xFF0B1924)
                        ),
                        radius = 1200f
                    )
                )
                .clickable(onClick = onSkip),
            contentAlignment = Alignment.Center
        ) {
            // Ambient sunrise radial aura
            Canvas(modifier = Modifier.size(260.dp)) {
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(
                            Color(0xFF10B981).copy(alpha = glowPulse),
                            Color(0xFFD4AF37).copy(alpha = glowPulse * 0.28f),
                            Color.Transparent
                        )
                    )
                )
            }

            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.padding(horizontal = 32.dp)
            ) {
                Box(
                    modifier = Modifier.graphicsLayer {
                        scaleX = emblemScale
                        scaleY = emblemScale
                        alpha = emblemAlpha
                    },
                    contentAlignment = Alignment.Center
                ) {
                    FarmBrandEmblem(sizeDp = 98)
                }

                Spacer(Modifier.height(4.dp))

                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                    modifier = Modifier.graphicsLayer {
                        alpha = textAlpha
                        translationY = textOffsetY
                    }
                ) {
                    Text(
                        text = "Tushar Green Agro",
                        color = Color.White,
                        fontSize = 26.sp,
                        fontWeight = FontWeight.ExtraBold,
                        letterSpacing = 0.3.sp,
                        textAlign = TextAlign.Center
                    )
                    Text(
                        text = if (isBengali) "স্মার্ট খামার, সবুজ ভবিষ্যৎ।" else "Smart Farming. Greener Future.",
                        color = Color(0xFFD4AF37),
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        textAlign = TextAlign.Center
                    )
                }

                Spacer(Modifier.height(10.dp))

                // Breathing circular arc loader (Emerald + Gold)
                Canvas(
                    modifier = Modifier
                        .size(36.dp)
                        .graphicsLayer { rotationZ = spinnerRotation }
                ) {
                    val strokeW = 3.dp.toPx()
                    drawArc(
                        color = Color.White.copy(alpha = 0.16f),
                        startAngle = 0f,
                        sweepAngle = 360f,
                        useCenter = false,
                        style = Stroke(width = strokeW)
                    )
                    drawArc(
                        brush = Brush.sweepGradient(
                            colors = listOf(Color(0xFF10B981), Color(0xFFD4AF37), Color(0xFF10B981))
                        ),
                        startAngle = -90f,
                        sweepAngle = 110f,
                        useCenter = false,
                        style = Stroke(width = strokeW, cap = StrokeCap.Round)
                    )
                }

                Box(
                    modifier = Modifier
                        .width(136.dp)
                        .height(3.dp)
                        .clip(RoundedCornerShape(2.dp))
                        .background(Color.White.copy(alpha = 0.18f))
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth(shimmerProgress)
                            .fillMaxHeight()
                            .clip(RoundedCornerShape(2.dp))
                            .background(
                                Brush.horizontalGradient(
                                    colors = listOf(Color(0xFF10B981), Color(0xFFD4AF37))
                                )
                            )
                    )
                }

                Spacer(Modifier.height(4.dp))
                Text(
                    text = if (isBengali) "চালিয়ে যেতে ট্যাপ করুন" else "Tap to continue",
                    color = Color.White.copy(alpha = 0.56f),
                    fontSize = 11.sp,
                    textAlign = TextAlign.Center
                )
            }
        }
    }
}

@Composable
fun FarmTopAppBar(
    farmName: String,
    role: UserRole,
    isOnline: Boolean,
    badgeCount: Int,
    showLockButton: Boolean,
    onOpenDrawer: () -> Unit,
    onOpenSearch: () -> Unit,
    onOpenAi: () -> Unit,
    onOpenReminders: () -> Unit,
    onLockApp: () -> Unit
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = MaterialTheme.colorScheme.surface,
        tonalElevation = 0.dp,
        shadowElevation = 0.dp
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                FarmHeaderIconButton(
                    icon = FarmIcons.Menu,
                    contentDescription = "Open Menu",
                    onClick = onOpenDrawer
                )
                FarmBrandEmblem(sizeDp = 32)
                Column(modifier = Modifier.weight(1f).padding(start = 2.dp)) {
                    Text(
                        text = farmName.ifBlank { "Tushar Green Agro" },
                        color = MaterialTheme.colorScheme.onSurface,
                        fontSize = 14.5.sp,
                        lineHeight = 18.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        Text(
                            text = "${role.name} •",
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            fontSize = 10.5.sp,
                            lineHeight = 13.sp,
                            maxLines = 1
                        )
                        Icon(
                            imageVector = if (isOnline) FarmIcons.Wifi else FarmIcons.WifiOff,
                            contentDescription = null,
                            tint = if (isOnline) FarmPalette.Success else FarmPalette.Warning,
                            modifier = Modifier.size(11.dp)
                        )
                        Text(
                            text = if (isOnline) "Online" else "Offline",
                            color = if (isOnline) MaterialTheme.colorScheme.onSurfaceVariant else FarmPalette.WarningDeep,
                            fontSize = 10.5.sp,
                            lineHeight = 13.sp,
                            fontWeight = if (isOnline) FontWeight.Normal else FontWeight.SemiBold,
                            maxLines = 1
                        )
                    }
                }
                Row(
                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    FarmHeaderIconButton(
                        icon = FarmIcons.Search,
                        contentDescription = "Search",
                        onClick = onOpenSearch
                    )
                    FarmHeaderIconButton(
                        icon = FarmIcons.Bot,
                        contentDescription = "AI Advisor",
                        tint = MaterialTheme.colorScheme.primary,
                        containerColor = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f),
                        onClick = onOpenAi
                    )
                    FarmHeaderIconButton(
                        icon = FarmIcons.BellOutline,
                        contentDescription = "Reminders",
                        showDot = badgeCount > 0,
                        onClick = onOpenReminders
                    )
                    if (showLockButton) {
                        FarmHeaderIconButton(
                            icon = FarmIcons.Lock,
                            contentDescription = "Lock App",
                            onClick = onLockApp
                        )
                    }
                }
            }
            HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outlineVariant)
        }
    }
}

@Composable
fun FarmBottomNavBar(
    bn: Boolean,
    activeSlot: Int, // 0=Home, 1=Animals, 3=Reports, 4=Menu (2 is Quick Add action)
    onSelectHome: () -> Unit,
    onSelectAnimals: () -> Unit,
    onQuickAdd: () -> Unit,
    onSelectReports: () -> Unit,
    onOpenMenu: () -> Unit
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = MaterialTheme.colorScheme.surface,
        tonalElevation = 0.dp,
        shadowElevation = 0.dp
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outlineVariant)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .height(60.dp)
                    .padding(horizontal = 4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                BottomNavSlot(
                    modifier = Modifier.weight(1f),
                    icon = FarmIcons.HomeOutline,
                    label = if (bn) "হোম" else "Home",
                    selected = activeSlot == 0,
                    onClick = onSelectHome
                )
                BottomNavSlot(
                    modifier = Modifier.weight(1f),
                    icon = FarmIcons.PawOutline,
                    label = if (bn) "পশু" else "Animals",
                    selected = activeSlot == 1,
                    onClick = onSelectAnimals
                )
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .clickable(onClick = onQuickAdd),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    Box(
                        modifier = Modifier
                            .width(48.dp)
                            .height(28.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(FarmPalette.PrimaryDark),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(FarmIcons.Add, contentDescription = "Quick Add", tint = Color.White, modifier = Modifier.size(18.dp))
                    }
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = if (bn) "যোগ" else "Add",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1
                    )
                }
                BottomNavSlot(
                    modifier = Modifier.weight(1f),
                    icon = FarmIcons.BarChart,
                    label = if (bn) "রিপোর্ট" else "Reports",
                    selected = activeSlot == 3,
                    onClick = onSelectReports
                )
                BottomNavSlot(
                    modifier = Modifier.weight(1f),
                    icon = FarmIcons.Menu,
                    label = if (bn) "মেনু" else "Menu",
                    selected = activeSlot == 4,
                    onClick = onOpenMenu
                )
            }
        }
    }
}

@Composable
private fun BottomNavSlot(
    modifier: Modifier,
    icon: ImageVector,
    label: String,
    selected: Boolean,
    onClick: () -> Unit
) {
    val activeBg = MaterialTheme.colorScheme.primaryContainer
    val activeInk = MaterialTheme.colorScheme.onPrimaryContainer
    val mutedInk = MaterialTheme.colorScheme.onSurfaceVariant
    Column(
        modifier = modifier
            .fillMaxHeight()
            .clickable(onClick = onClick),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Box(
            modifier = Modifier
                .width(48.dp)
                .height(28.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(if (selected) activeBg else Color.Transparent),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = if (selected) activeInk else mutedInk,
                modifier = Modifier.size(18.dp)
            )
        }
        Spacer(Modifier.height(2.dp))
        Text(
            text = label,
            fontSize = 11.sp,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            color = if (selected) MaterialTheme.colorScheme.primary else mutedInk,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

fun navSectionIcon(section: NavSection): ImageVector = when (section) {
    NavSection.DASHBOARD -> FarmIcons.HomeOutline
    NavSection.ANIMALS -> FarmIcons.PawOutline
    NavSection.POULTRY -> FarmIcons.Egg
    NavSection.HEALTH -> FarmIcons.HeartPulse
    NavSection.BREEDING -> FarmIcons.HeartOutline
    NavSection.GROWTH -> FarmIcons.TrendingUp
    NavSection.FEED -> FarmIcons.Wheat
    NavSection.FODDER -> FarmIcons.Sprout
    NavSection.FINANCE -> FarmIcons.WalletOutline
    NavSection.SALES -> FarmIcons.ShoppingCart
    NavSection.INVENTORY -> FarmIcons.Pill
    NavSection.WORKERS -> FarmIcons.CheckCircle
    NavSection.DAIRY -> FarmIcons.Milk
    NavSection.EGG_HATCHERY -> FarmIcons.Egg
    NavSection.AI_ADVISOR -> FarmIcons.Bot
    NavSection.SIMULATOR -> FarmIcons.BarChart
    NavSection.REPORTS -> FarmIcons.BarChart
    NavSection.NOTIFICATIONS -> FarmIcons.BellOutline
    NavSection.AUTOMATION -> FarmIcons.Bot
    NavSection.SHARING -> FarmIcons.Info
    NavSection.SECURITY -> FarmIcons.Shield
    NavSection.SETTINGS -> FarmIcons.Settings
}

@Composable
fun FarmNavigationDrawerSheet(
    bn: Boolean,
    farmName: String,
    farms: List<FarmProfile>,
    activeFarmId: String,
    activeSection: NavSection,
    themeMode: ThemeMode,
    reminderBadge: Int,
    onClose: () -> Unit,
    onOpenScanner: () -> Unit,
    onSwitchFarm: (String) -> Unit,
    onSelectSection: (NavSection) -> Unit,
    onToggleLanguage: () -> Unit,
    onCycleTheme: () -> Unit
) {
    ModalDrawerSheet(
        modifier = Modifier.width(296.dp),
        drawerContainerColor = MaterialTheme.colorScheme.surface,
        drawerContentColor = MaterialTheme.colorScheme.onSurface
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // Drawer Header
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                FarmBrandEmblem(sizeDp = 30)
                Text(
                    text = farmName.ifBlank { "Tushar Green Agro" },
                    fontWeight = FontWeight.Bold,
                    fontSize = 15.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                IconButton(onClick = onClose, modifier = Modifier.size(32.dp)) {
                    Icon(FarmIcons.Close, contentDescription = "Close", modifier = Modifier.size(18.dp))
                }
            }
            HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outlineVariant)

            // QR Scanner CTA
            OutlinedButton(
                onClick = { onClose(); onOpenScanner() },
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp)
            ) {
                Icon(FarmIcons.QrCodeScanner, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
                Text(
                    text = if (bn) "QR ও বারকোড স্ক্যান করুন" else "Scan QR & Barcode",
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1
                )
            }

            if (farms.size > 1) {
                LazyRow(
                    modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp),
                    contentPadding = PaddingValues(horizontal = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    items(farms, key = { it.id }) { f ->
                        FilterChip(
                            selected = f.id == activeFarmId,
                            onClick = { onSwitchFarm(f.id) },
                            label = { Text(f.name, maxLines = 1, fontSize = 12.sp) }
                        )
                    }
                }
            }

            // 22 Numbered Sections
            LazyColumn(
                modifier = Modifier.weight(1f).fillMaxWidth(),
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                itemsIndexed(NavSection.entries) { idx, section ->
                    val isSelected = section == activeSection
                    val num = if (bn) FarmCalculators.toBengaliDigits("${idx + 1}") else "${idx + 1}"
                    val label = "$num. ${if (bn) section.bn else section.en}"
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (isSelected) MaterialTheme.colorScheme.primaryContainer else Color.Transparent)
                            .clickable { onSelectSection(section) }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            imageVector = navSectionIcon(section),
                            contentDescription = null,
                            tint = if (isSelected) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = label,
                            fontSize = 13.5.sp,
                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                            color = if (isSelected) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        if (section == NavSection.NOTIFICATIONS && reminderBadge > 0) {
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(FarmPalette.Error)
                                    .padding(horizontal = 6.dp, vertical = 2.dp)
                            ) {
                                Text(
                                    text = reminderBadge.coerceAtMost(99).toString(),
                                    color = Color.White,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }

            // Footer: Language + Theme
            HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outlineVariant)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = onToggleLanguage,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp)
                ) {
                    Text(if (bn) "English" else "বাংলা", fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                }
                val themeLabel = when (themeMode) {
                    ThemeMode.SYSTEM -> "System"
                    ThemeMode.LIGHT -> "Light"
                    ThemeMode.DARK -> "Dark"
                }
                OutlinedButton(
                    onClick = onCycleTheme,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp)
                ) {
                    Text(themeLabel, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun QuickAddBottomSheet(
    bn: Boolean,
    onSelectAction: (QuickAddAction) -> Unit,
    onOpenConverter: () -> Unit,
    onDismiss: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface,
        contentColor = MaterialTheme.colorScheme.onSurface,
        shape = RoundedCornerShape(topStart = FarmRadius.sheet, topEnd = FarmRadius.sheet)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 580.dp)
                .navigationBarsPadding()
                .padding(horizontal = 16.dp)
                .padding(bottom = 16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                    Text(
                        text = if (bn) "দ্রুত যোগ করুন (১৭টি অপশন)" else "Quick Add Record (17 Actions)",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = if (bn) "যেকোনো মডিউলে সরাসরি নতুন এন্ট্রি করুন" else "Jump directly to record an entry",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(34.dp)) {
                    Icon(FarmIcons.Close, contentDescription = "Close", modifier = Modifier.size(18.dp))
                }
            }

            val rows = remember { QuickAddCatalog.actions.chunked(2) }
            LazyColumn(
                modifier = Modifier.weight(1f, fill = false),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(rows, key = { it.first().id }) { pair ->
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        pair.forEach { action ->
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(MaterialTheme.colorScheme.background)
                                    .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(12.dp))
                                    .clickable {
                                        onSelectAction(action)
                                        onDismiss()
                                    }
                                    .padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(3.dp)
                            ) {
                                Text(
                                    text = if (bn) action.bn else action.en,
                                    fontWeight = FontWeight.SemiBold,
                                    fontSize = 13.sp,
                                    color = MaterialTheme.colorScheme.onSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = if (bn) action.descBn else action.descEn,
                                    fontSize = 11.sp,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                        if (pair.size == 1) {
                            Spacer(Modifier.weight(1f))
                        }
                    }
                }
            }

            HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outlineVariant)
            Button(
                onClick = { onDismiss(); onOpenConverter() },
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = MaterialTheme.colorScheme.primaryContainer,
                    contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                )
            ) {
                Text(
                    text = if (bn) "অফলাইন জমি ও ওজন কনভার্টার খুলুন" else "Open Land & Weight Unit Converters",
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp
                )
            }
        }
    }
}

@Composable
fun FarmDualBarChart(
    bn: Boolean,
    points: List<FarmCalculators.MonthlyFinancePoint>,
    modifier: Modifier = Modifier
) {
    val gridColor = MaterialTheme.colorScheme.outlineVariant
    val maxVal = remember(points) {
        points.maxOfOrNull { maxOf(it.income, it.expense) }?.coerceAtLeast(100.0) ?: 100.0
    }
    FarmCard(modifier = modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = if (bn) "৬ মাসের আয় বনাম ব্যয়" else "6-Month Income vs Expense",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.weight(1f).padding(end = 8.dp),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                LegendDot(FarmPalette.Success, if (bn) "আয়" else "Inc")
                LegendDot(FarmPalette.Error, if (bn) "ব্যয়" else "Exp")
            }
        }
        Spacer(Modifier.height(12.dp))
        Canvas(modifier = Modifier.fillMaxWidth().height(136.dp)) {
            val w = size.width
            val h = size.height
            val dash = PathEffect.dashPathEffect(floatArrayOf(6f, 6f), 0f)
            for (i in 0..3) {
                val y = h * (i / 3f)
                drawLine(gridColor, Offset(0f, y), Offset(w, y), strokeWidth = 1.dp.toPx(), pathEffect = dash)
            }
            if (points.isNotEmpty()) {
                val slotW = w / points.size
                val barW = (slotW * 0.28f).coerceIn(6.dp.toPx(), 18.dp.toPx())
                val gap = 3.dp.toPx()
                val cr = CornerRadius(4.dp.toPx(), 4.dp.toPx())
                points.forEachIndexed { idx, pt ->
                    val cx = slotW * idx + slotW / 2f
                    val incH = ((pt.income / maxVal).toFloat() * (h - 6.dp.toPx())).coerceAtLeast(if (pt.income > 0) 3.dp.toPx() else 0f)
                    val expH = ((pt.expense / maxVal).toFloat() * (h - 6.dp.toPx())).coerceAtLeast(if (pt.expense > 0) 3.dp.toPx() else 0f)
                    if (incH > 0f) {
                        drawRoundRect(
                            color = FarmPalette.Success,
                            topLeft = Offset(cx - gap / 2f - barW, h - incH),
                            size = Size(barW, incH),
                            cornerRadius = cr
                        )
                    }
                    if (expH > 0f) {
                        drawRoundRect(
                            color = FarmPalette.Error,
                            topLeft = Offset(cx + gap / 2f, h - expH),
                            size = Size(barW, expH),
                            cornerRadius = cr
                        )
                    }
                }
            }
        }
        Spacer(Modifier.height(6.dp))
        Row(modifier = Modifier.fillMaxWidth()) {
            points.forEach { pt ->
                Text(
                    text = if (bn) pt.labelBn else pt.labelEn,
                    modifier = Modifier.weight(1f),
                    textAlign = TextAlign.Center,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1
                )
            }
        }
    }
}

@Composable
private fun LegendDot(color: Color, label: String) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(color))
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
fun FarmExpenseDonutChart(
    bn: Boolean,
    slices: List<FarmCalculators.ExpenseSlice>,
    modifier: Modifier = Modifier
) {
    val total = remember(slices) { slices.sumOf { it.amount } }
    val trackColor = MaterialTheme.colorScheme.surfaceVariant
    FarmCard(modifier = modifier.fillMaxWidth()) {
        Text(
            text = if (bn) "খাতভিত্তিক ব্যয় বিশ্লেষণ" else "Expense Breakdown by Category",
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold
        )
        Spacer(Modifier.height(12.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Box(modifier = Modifier.size(112.dp), contentAlignment = Alignment.Center) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    val strokePx = 18.dp.toPx()
                    val inset = strokePx / 2f
                    val arcSize = Size(size.width - strokePx, size.height - strokePx)
                    val topLeft = Offset(inset, inset)
                    if (slices.isEmpty() || total <= 0.0) {
                        drawArc(trackColor, 0f, 360f, false, topLeft, arcSize, style = Stroke(strokePx))
                    } else {
                        var startAngle = -90f
                        slices.forEachIndexed { idx, s ->
                            val sweep = (s.share * 360f).coerceAtLeast(2f)
                            drawArc(
                                color = FarmPalette.ChartSlices[idx % FarmPalette.ChartSlices.size],
                                startAngle = startAngle,
                                sweepAngle = (sweep - 1.5f).coerceAtLeast(1f),
                                useCenter = false,
                                topLeft = topLeft,
                                size = arcSize,
                                style = Stroke(strokePx, cap = StrokeCap.Butt)
                            )
                            startAngle += sweep
                        }
                    }
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = if (bn) "মোট ব্যয়" else "Total",
                        fontSize = 10.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = FarmCalculators.formatBDTLocalized(total, bn),
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.padding(horizontal = 10.dp)
                    )
                }
            }
            if (slices.isEmpty()) {
                Text(
                    text = if (bn) "নির্বাচিত সময়ে কোনো ব্যয় রেকর্ড নেই।" else "No expense records in this range.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.weight(1f)
                )
            } else {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    slices.forEachIndexed { idx, s ->
                        val pct = (s.share * 100f).roundToInt()
                        val pctStr = if (bn) "${FarmCalculators.toBengaliDigits(pct.toString())}%" else "$pct%"
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(9.dp)
                                    .clip(CircleShape)
                                    .background(FarmPalette.ChartSlices[idx % FarmPalette.ChartSlices.size])
                            )
                            Text(
                                text = s.category,
                                style = MaterialTheme.typography.bodySmall,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f)
                            )
                            Text(
                                text = pctStr,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun GlobalSearchDialog(
    bn: Boolean,
    state: AndroidFarmUiState,
    onOpenAnimal: (String) -> Unit,
    onOpenInventory: () -> Unit,
    onOpenReminders: () -> Unit,
    onDismiss: () -> Unit
) {
    var query by remember { mutableStateOf("") }
    val farmId = state.activeFarmId
    val q = query.trim().lowercase()
    val animals = remember(q, state.animals, farmId) {
        if (q.isEmpty()) emptyList()
        else state.animals.filter {
            it.farmId == farmId && !it.archived &&
                (it.id.lowercase().contains(q) || it.name.lowercase().contains(q) || it.breed.lowercase().contains(q))
        }.take(6)
    }
    val itemsInv = remember(q, state.inventory, farmId) {
        if (q.isEmpty()) emptyList()
        else state.inventory.filter {
            it.farmId == farmId && (it.name.lowercase().contains(q) || it.barcode.lowercase().contains(q))
        }.take(5)
    }
    val rems = remember(q, state.reminderItems, farmId) {
        if (q.isEmpty()) emptyList()
        else state.reminderItems.filter {
            it.farmId == farmId &&
                (it.titleBn.lowercase().contains(q) || it.titleEn.lowercase().contains(q) || it.animalId.lowercase().contains(q))
        }.take(5)
    }

    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Surface(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp).heightIn(max = 540.dp).imePadding(),
            shape = RoundedCornerShape(22.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = if (bn) "গ্লোবাল সার্চ" else "Global Search",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.weight(1f)
                    )
                    IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                        Icon(FarmIcons.Close, contentDescription = "Close", modifier = Modifier.size(18.dp))
                    }
                }
                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    placeholder = { Text(if (bn) "পশু ID, নাম, স্টক বা রিমাইন্ডার..." else "Animal ID, name, stock or reminder...") },
                    leadingIcon = { Icon(FarmIcons.Search, contentDescription = null) },
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        unfocusedContainerColor = MaterialTheme.colorScheme.background,
                        focusedContainerColor = MaterialTheme.colorScheme.background,
                        unfocusedBorderColor = MaterialTheme.colorScheme.outline,
                        focusedBorderColor = MaterialTheme.colorScheme.primary
                    ),
                    modifier = Modifier.fillMaxWidth()
                )
                Column(
                    modifier = Modifier.weight(1f, fill = false).verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    if (q.isEmpty()) {
                        Text(
                            text = if (bn) "খুঁজতে যেকোনো পশুর নাম, TAF আইডি, বারকোড বা টিকার নাম লিখুন।" else "Type an animal name, TAF ID, barcode, or reminder title.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    } else if (animals.isEmpty() && itemsInv.isEmpty() && rems.isEmpty()) {
                        Text(
                            text = if (bn) "কোনো ফলাফল পাওয়া যায়নি।" else "No matching records found.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    if (animals.isNotEmpty()) {
                        Text(if (bn) "পশু-পাখি" else "Animals", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)
                        animals.forEach { a ->
                            SearchResultRow("${a.name} (${a.id})", "${a.breed} · ${a.status}") {
                                onDismiss(); onOpenAnimal(a.id)
                            }
                        }
                    }
                    if (itemsInv.isNotEmpty()) {
                        Text(if (bn) "স্টক ও ইনভেন্টরি" else "Inventory", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)
                        itemsInv.forEach { inv ->
                            SearchResultRow(inv.name, "${inv.category} · ${inv.quantity} ${inv.unit}") {
                                onDismiss(); onOpenInventory()
                            }
                        }
                    }
                    if (rems.isNotEmpty()) {
                        Text(if (bn) "রিমাইন্ডার" else "Reminders", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)
                        rems.forEach { r ->
                            SearchResultRow(if (bn) r.titleBn else r.titleEn, "${r.animalId} · ${SmartReminderEngine.formatDisplayDate(r.activeDueDate)}") {
                                onDismiss(); onOpenReminders()
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SearchResultRow(title: String, subtitle: String, onClick: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(MaterialTheme.colorScheme.background)
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(10.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 9.dp)
    ) {
        Text(title, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(subtitle, fontSize = 11.5.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun OfflineConverterDialog(bn: Boolean, onDismiss: () -> Unit) {
    var landVal by remember { mutableStateOf("33") }
    var landUnit by remember { mutableStateOf("decimal") }
    var weightVal by remember { mutableStateOf("50") }
    var weightUnit by remember { mutableStateOf("kg") }
    val land = remember(landVal, landUnit) { FarmCalculators.convertLand(landVal.toDoubleOrNull() ?: 0.0, landUnit) }
    val weight = remember(weightVal, weightUnit) { FarmCalculators.convertWeight(weightVal.toDoubleOrNull() ?: 0.0, weightUnit) }

    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Surface(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp).imePadding(),
            shape = RoundedCornerShape(22.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
        ) {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = if (bn) "অফলাইন জমি ও ওজন কনভার্টার" else "Offline Land & Weight Converter",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.weight(1f)
                    )
                    IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                        Icon(FarmIcons.Close, contentDescription = "Close", modifier = Modifier.size(18.dp))
                    }
                }
                Text(if (bn) "জমির হিসাব (১ বিঘা = ৩৩ শতক)" else "Land Units (1 Bigha = 33 Decimal)", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    val units = listOf("decimal" to (if (bn) "শতক" else "Decimal"), "bigha" to (if (bn) "বিঘা" else "Bigha"), "acre" to (if (bn) "একর" else "Acre"), "hectare" to (if (bn) "হেক্টর" else "Hectare"))
                    items(units) { (k, lbl) ->
                        FilterChip(selected = landUnit == k, onClick = { landUnit = k }, label = { Text(lbl, fontSize = 12.sp) })
                    }
                }
                OutlinedTextField(
                    value = landVal,
                    onValueChange = { landVal = it },
                    label = { Text(if (bn) "পরিমাণ" else "Value") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.fillMaxWidth()
                )
                Text(
                    text = if (bn) "শতক: %.2f · বিঘা: %.2f · একর: %.2f · হেক্টর: %.3f".format(land.decimal, land.bigha, land.acre, land.hectare)
                    else "Dec: %.2f · Bigha: %.2f · Acre: %.2f · Ha: %.3f".format(land.decimal, land.bigha, land.acre, land.hectare),
                    style = MaterialTheme.typography.bodySmall,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.primary
                )

                HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outlineVariant)
                Text(if (bn) "ওজন রূপান্তর" else "Weight Units", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("gram" to (if (bn) "গ্রাম" else "Gram"), "kg" to (if (bn) "কেজি" else "Kg"), "ton" to (if (bn) "টন" else "Ton")).forEach { (k, lbl) ->
                        FilterChip(selected = weightUnit == k, onClick = { weightUnit = k }, label = { Text(lbl, fontSize = 12.sp) })
                    }
                }
                OutlinedTextField(
                    value = weightVal,
                    onValueChange = { weightVal = it },
                    label = { Text(if (bn) "ওজন" else "Weight") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.fillMaxWidth()
                )
                Text(
                    text = if (bn) "গ্রাম: %.0f · কেজি: %.2f · টন: %.4f".format(weight.gram, weight.kg, weight.ton)
                    else "g: %.0f · kg: %.2f · ton: %.4f".format(weight.gram, weight.kg, weight.ton),
                    style = MaterialTheme.typography.bodySmall,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.primary
                )
            }
        }
    }
}
