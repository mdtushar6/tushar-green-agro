package com.goatfarm.manager

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.Warning
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.unit.dp

/**
 * Lightweight icon registry backed by material-icons-core + crisp custom vector icons
 * so the app retains every Material icon without bundling the 35 MB extended icon jar.
 */
object FarmIcons {
    val Home = Icons.Filled.Home
    val Add = Icons.Filled.Add
    val ArrowBack = Icons.AutoMirrored.Filled.ArrowBack
    val Check = Icons.Filled.Check
    val CheckCircle = Icons.Filled.CheckCircle
    val DateRange = Icons.Filled.DateRange
    val Delete = Icons.Filled.Delete
    val Edit = Icons.Filled.Edit
    val Favorite = Icons.Filled.Favorite
    val Info = Icons.Filled.Info
    val KeyboardArrowDown = Icons.Filled.KeyboardArrowDown
    val Lock = Icons.Filled.Lock
    val Menu = Icons.Filled.Menu
    val Notifications = Icons.Filled.Notifications
    val Refresh = Icons.Filled.Refresh
    val Search = Icons.Filled.Search
    val Settings = Icons.Filled.Settings
    val ShoppingCart = Icons.Filled.ShoppingCart
    val Star = Icons.Filled.Star
    val Warning = Icons.Filled.Warning
    val Build = Icons.Filled.Build

    val Pets: ImageVector by lazy {
        ImageVector.Builder("Pets", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black)) {
                moveTo(4.5f, 9.5f); curveTo(3.1f, 9.5f, 2f, 10.6f, 2f, 12f); curveTo(2f, 13.4f, 3.1f, 14.5f, 4.5f, 14.5f); curveTo(5.9f, 14.5f, 7f, 13.4f, 7f, 12f); curveTo(7f, 10.6f, 5.9f, 9.5f, 4.5f, 9.5f); close()
                moveTo(9f, 5.5f); curveTo(7.6f, 5.5f, 6.5f, 6.6f, 6.5f, 8f); curveTo(6.5f, 9.4f, 7.6f, 10.5f, 9f, 10.5f); curveTo(10.4f, 10.5f, 11.5f, 9.4f, 11.5f, 8f); curveTo(11.5f, 6.6f, 10.4f, 5.5f, 9f, 5.5f); close()
                moveTo(15f, 5.5f); curveTo(13.6f, 5.5f, 12.5f, 6.6f, 12.5f, 8f); curveTo(12.5f, 9.4f, 13.6f, 10.5f, 15f, 10.5f); curveTo(16.4f, 10.5f, 17.5f, 9.4f, 17.5f, 8f); curveTo(17.5f, 6.6f, 16.4f, 5.5f, 15f, 5.5f); close()
                moveTo(19.5f, 9.5f); curveTo(18.1f, 9.5f, 17f, 10.6f, 17f, 12f); curveTo(17f, 13.4f, 18.1f, 14.5f, 19.5f, 14.5f); curveTo(20.9f, 14.5f, 22f, 13.4f, 22f, 12f); curveTo(22f, 10.6f, 20.9f, 9.5f, 19.5f, 9.5f); close()
                moveTo(17.34f, 14.86f); curveTo(16.5f, 13.8f, 15.1f, 13f, 13.5f, 13f); lineTo(10.5f, 13f); curveTo(8.9f, 13f, 7.5f, 13.8f, 6.66f, 14.86f); curveTo(5.6f, 16.2f, 5f, 17.6f, 5f, 19f); curveTo(5f, 20.66f, 6.34f, 21.5f, 8f, 21.5f); curveTo(9.1f, 21.5f, 10.5f, 21f, 12f, 21f); curveTo(13.5f, 21f, 14.9f, 21.5f, 16f, 21.5f); curveTo(17.66f, 21.5f, 19f, 20.66f, 19f, 19f); curveTo(19f, 17.6f, 18.4f, 16.2f, 17.34f, 14.86f); close()
            }
        }.build()
    }

    val Wallet: ImageVector by lazy {
        ImageVector.Builder("Wallet", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black)) {
                moveTo(21f, 18f); lineTo(21f, 19f); curveTo(21f, 20.1f, 20.1f, 21f, 19f, 21f); lineTo(5f, 21f); curveTo(3.89f, 21f, 3f, 20.1f, 3f, 19f); lineTo(3f, 5f); curveTo(3f, 3.9f, 3.89f, 3f, 5f, 3f); lineTo(19f, 3f); curveTo(20.1f, 3f, 21f, 3.9f, 21f, 5f); lineTo(21f, 6f); lineTo(12f, 6f); curveTo(10.89f, 6f, 10f, 6.9f, 10f, 8f); lineTo(10f, 16f); curveTo(10f, 17.1f, 10.89f, 18f, 12f, 18f); close()
                moveTo(12f, 16f); lineTo(22f, 16f); lineTo(22f, 8f); lineTo(12f, 8f); close()
                moveTo(16f, 13.5f); curveTo(15.17f, 13.5f, 14.5f, 12.83f, 14.5f, 12f); curveTo(14.5f, 11.17f, 15.17f, 10.5f, 16f, 10.5f); curveTo(16.83f, 10.5f, 17.5f, 11.17f, 17.5f, 12f); curveTo(17.5f, 12.83f, 16.83f, 13.5f, 16f, 13.5f); close()
            }
        }.build()
    }

    val Shield: ImageVector by lazy {
        ImageVector.Builder("Shield", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black)) {
                moveTo(12f, 1f); lineTo(3f, 5f); lineTo(3f, 11f); curveTo(3f, 16.55f, 6.84f, 21.74f, 12f, 23f); curveTo(17.16f, 21.74f, 21f, 16.55f, 21f, 11f); lineTo(21f, 5f); close()
            }
        }.build()
    }

    val Sparkle: ImageVector by lazy {
        ImageVector.Builder("Sparkle", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black)) {
                moveTo(12f, 2f); lineTo(14.4f, 9.6f); lineTo(22f, 12f); lineTo(14.4f, 14.4f); lineTo(12f, 22f); lineTo(9.6f, 14.4f); lineTo(2f, 12f); lineTo(9.6f, 9.6f); close()
            }
        }.build()
    }

    val Cloud: ImageVector by lazy {
        ImageVector.Builder("Cloud", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black)) {
                moveTo(19.35f, 10.04f); curveTo(18.67f, 6.59f, 15.64f, 4f, 12f, 4f); curveTo(9.11f, 4f, 6.6f, 5.64f, 5.35f, 8.04f); curveTo(2.34f, 8.36f, 0f, 10.91f, 0f, 14f); curveTo(0f, 17.31f, 2.69f, 20f, 6f, 20f); lineTo(19f, 20f); curveTo(21.76f, 20f, 24f, 17.76f, 24f, 15f); curveTo(24f, 12.36f, 21.95f, 10.22f, 19.35f, 10.04f); close()
            }
        }.build()
    }

    val Visibility: ImageVector by lazy {
        ImageVector.Builder("Visibility", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black)) {
                moveTo(12f, 4.5f); curveTo(7f, 4.5f, 2.73f, 7.61f, 1f, 12f); curveTo(2.73f, 16.39f, 7f, 19.5f, 12f, 19.5f); curveTo(17f, 19.5f, 21.27f, 16.39f, 23f, 12f); curveTo(21.27f, 7.61f, 17f, 4.5f, 12f, 4.5f); close()
                moveTo(12f, 17f); curveTo(9.24f, 17f, 7f, 14.76f, 7f, 12f); curveTo(7f, 9.24f, 9.24f, 7f, 12f, 7f); curveTo(14.76f, 7f, 17f, 9.24f, 17f, 12f); curveTo(17f, 14.76f, 14.76f, 17f, 12f, 17f); close()
            }
        }.build()
    }

    val VisibilityOff: ImageVector by lazy {
        ImageVector.Builder("VisibilityOff", 24.dp, 24.dp, 24f, 24f).apply {
            path(stroke = SolidColor(Color.Black), strokeLineWidth = 2f, strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round) {
                moveTo(3f, 3f); lineTo(21f, 21f)
                moveTo(10.58f, 10.58f); curveTo(9.8f, 11.37f, 9.8f, 12.63f, 10.58f, 13.42f)
                moveTo(4f, 12f); curveTo(6.5f, 7.5f, 9.5f, 6f, 12f, 6f); curveTo(14.5f, 6f, 17.5f, 7.5f, 20f, 12f)
                moveTo(4f, 12f); curveTo(6.5f, 16.5f, 9.5f, 18f, 12f, 18f); curveTo(14.5f, 18f, 17.5f, 16.5f, 20f, 12f)
            }
        }.build()
    }

    val VolumeUp: ImageVector by lazy {
        ImageVector.Builder("VolumeUp", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black)) {
                moveTo(3f, 9f); lineTo(3f, 15f); lineTo(7f, 15f); lineTo(12f, 20f); lineTo(12f, 4f); lineTo(7f, 9f); close()
                moveTo(16.5f, 12f); curveTo(16.5f, 10.23f, 15.48f, 8.71f, 14f, 7.97f); lineTo(14f, 16.02f); curveTo(15.48f, 15.29f, 16.5f, 13.77f, 16.5f, 12f); close()
            }
        }.build()
    }

    val Sun: ImageVector by lazy {
        ImageVector.Builder("Sun", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black)) {
                moveTo(12f, 7f); curveTo(9.24f, 7f, 7f, 9.24f, 7f, 12f); curveTo(7f, 14.76f, 9.24f, 17f, 12f, 17f); curveTo(14.76f, 17f, 17f, 14.76f, 17f, 12f); curveTo(17f, 9.24f, 14.76f, 7f, 12f, 7f); close()
                moveTo(11f, 1f); lineTo(13f, 1f); lineTo(13f, 4f); lineTo(11f, 4f); close()
                moveTo(11f, 20f); lineTo(13f, 20f); lineTo(13f, 23f); lineTo(11f, 23f); close()
                moveTo(1f, 11f); lineTo(4f, 11f); lineTo(4f, 13f); lineTo(1f, 13f); close()
                moveTo(20f, 11f); lineTo(23f, 11f); lineTo(23f, 13f); lineTo(20f, 13f); close()
            }
        }.build()
    }

    val Vaccine: ImageVector by lazy {
        ImageVector.Builder("Vaccine", 24.dp, 24.dp, 24f, 24f).apply {
            path(stroke = SolidColor(Color.Black), strokeLineWidth = 2f, strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round) {
                moveTo(18f, 2f); lineTo(22f, 6f)
                moveTo(17f, 7f); lineTo(20f, 4f)
                moveTo(19f, 9f); lineTo(8.7f, 19.3f); curveTo(7.7f, 20.3f, 6.2f, 20.3f, 5.3f, 19.3f); lineTo(4.7f, 18.7f); curveTo(3.7f, 17.8f, 3.7f, 16.3f, 4.7f, 15.3f); lineTo(15f, 5f)
                moveTo(11f, 9f); lineTo(15f, 13f)
                moveTo(5f, 19f); lineTo(2f, 22f)
            }
        }.build()
    }

    val MoreVert: ImageVector by lazy {
        ImageVector.Builder("MoreVert", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black)) {
                moveTo(12f, 4f); curveTo(13.1f, 4f, 14f, 4.9f, 14f, 6f); curveTo(14f, 7.1f, 13.1f, 8f, 12f, 8f); curveTo(10.9f, 8f, 10f, 7.1f, 10f, 6f); curveTo(10f, 4.9f, 10.9f, 4f, 12f, 4f); close()
                moveTo(12f, 10f); curveTo(13.1f, 10f, 14f, 10.9f, 14f, 12f); curveTo(14f, 13.1f, 13.1f, 14f, 12f, 14f); curveTo(10.9f, 14f, 10f, 13.1f, 10f, 12f); curveTo(10f, 10.9f, 10.9f, 10f, 12f, 10f); close()
                moveTo(12f, 16f); curveTo(13.1f, 16f, 14f, 16.9f, 14f, 18f); curveTo(14f, 19.1f, 13.1f, 20f, 12f, 20f); curveTo(10.9f, 20f, 10f, 19.1f, 10f, 18f); curveTo(10f, 16.9f, 10.9f, 16f, 12f, 16f); close()
            }
        }.build()
    }

    val QrCodeScanner: ImageVector by lazy {
        ImageVector.Builder("QrCodeScanner", 24.dp, 24.dp, 24f, 24f).apply {
            path(stroke = SolidColor(Color.Black), strokeLineWidth = 2f, strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round) {
                moveTo(3f, 7f); lineTo(3f, 3f); lineTo(7f, 3f)
                moveTo(17f, 3f); lineTo(21f, 3f); lineTo(21f, 7f)
                moveTo(21f, 17f); lineTo(21f, 21f); lineTo(17f, 21f)
                moveTo(7f, 21f); lineTo(3f, 21f); lineTo(3f, 17f)
                moveTo(7f, 12f); lineTo(17f, 12f)
            }
            path(fill = SolidColor(Color.Black)) {
                moveTo(7f, 7f); lineTo(10f, 7f); lineTo(10f, 10f); lineTo(7f, 10f); close()
                moveTo(14f, 7f); lineTo(17f, 7f); lineTo(17f, 10f); lineTo(14f, 10f); close()
                moveTo(7f, 14f); lineTo(10f, 14f); lineTo(10f, 17f); lineTo(7f, 17f); close()
                moveTo(14f, 14f); lineTo(17f, 14f); lineTo(17f, 17f); lineTo(14f, 17f); close()
            }
        }.build()
    }

    val FlashOn: ImageVector by lazy {
        ImageVector.Builder("FlashOn", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black)) {
                moveTo(7f, 2f); lineTo(17f, 2f); lineTo(13f, 10f); lineTo(17f, 10f); lineTo(9f, 22f); lineTo(11f, 13f); lineTo(7f, 13f); close()
            }
        }.build()
    }

    val Close: ImageVector by lazy {
        ImageVector.Builder("Close", 24.dp, 24.dp, 24f, 24f).apply {
            path(stroke = SolidColor(Color.Black), strokeLineWidth = 2.2f, strokeLineCap = StrokeCap.Round) {
                moveTo(6f, 6f); lineTo(18f, 18f)
                moveTo(18f, 6f); lineTo(6f, 18f)
            }
        }.build()
    }

    val ImagePicker: ImageVector by lazy {
        ImageVector.Builder("ImagePicker", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black)) {
                moveTo(19f, 3f); lineTo(5f, 3f); curveTo(3.9f, 3f, 3f, 3.9f, 3f, 5f); lineTo(3f, 19f); curveTo(3f, 20.1f, 3.9f, 21f, 5f, 21f); lineTo(19f, 21f); curveTo(20.1f, 21f, 21f, 20.1f, 21f, 19f); lineTo(21f, 5f); curveTo(21f, 3.9f, 20.1f, 3f, 19f, 3f); close()
                moveTo(19f, 19f); lineTo(5f, 19f); lineTo(5f, 5f); lineTo(19f, 5f); lineTo(19f, 19f); close()
                moveTo(13.96f, 12.29f); lineTo(11.21f, 15.83f); lineTo(9.25f, 13.47f); lineTo(6.5f, 17f); lineTo(17.5f, 17f); close()
            }
        }.build()
    }

    val Droplet: ImageVector by lazy {
        ImageVector.Builder("Droplet", 24.dp, 24.dp, 24f, 24f).apply {
            path(fill = SolidColor(Color.Black)) {
                moveTo(12f, 2.5f); curveTo(12f, 2.5f, 5.5f, 10.2f, 5.5f, 14.8f); curveTo(5.5f, 18.5f, 8.4f, 21.5f, 12f, 21.5f); curveTo(15.6f, 21.5f, 18.5f, 18.5f, 18.5f, 14.8f); curveTo(18.5f, 10.2f, 12f, 2.5f, 12f, 2.5f); close()
            }
        }.build()
    }

    val Wind: ImageVector by lazy {
        ImageVector.Builder("Wind", 24.dp, 24.dp, 24f, 24f).apply {
            path(stroke = SolidColor(Color.Black), strokeLineWidth = 2f, strokeLineCap = StrokeCap.Round) {
                moveTo(3f, 8f); lineTo(16f, 8f); curveTo(18.2f, 8f, 19.5f, 6.5f, 19f, 5f); curveTo(18.5f, 3.8f, 17f, 3.5f, 16f, 4.5f)
                moveTo(3f, 12f); lineTo(19f, 12f); curveTo(20.8f, 12f, 22f, 13.3f, 21.5f, 15f); curveTo(21f, 16.5f, 19.2f, 16.8f, 18.3f, 15.6f)
                moveTo(3f, 16f); lineTo(13f, 16f); curveTo(14.6f, 16f, 15.5f, 17.4f, 14.8f, 19f)
            }
        }.build()
    }

    private fun outlinedIcon(name: String, block: androidx.compose.ui.graphics.vector.PathBuilder.() -> Unit): ImageVector =
        ImageVector.Builder(name, 24.dp, 24.dp, 24f, 24f).apply {
            path(
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 1.9f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
                pathBuilder = block
            )
        }.build()

    val HomeOutline: ImageVector by lazy {
        outlinedIcon("HomeOutline") {
            moveTo(3f, 10.5f); lineTo(12f, 3f); lineTo(21f, 10.5f)
            moveTo(5f, 9f); lineTo(5f, 20f); curveTo(5f, 20.55f, 5.45f, 21f, 6f, 21f); lineTo(18f, 21f); curveTo(18.55f, 21f, 19f, 20.55f, 19f, 20f); lineTo(19f, 9f)
            moveTo(9.5f, 21f); lineTo(9.5f, 14f); lineTo(14.5f, 14f); lineTo(14.5f, 21f)
        }
    }

    val BellOutline: ImageVector by lazy {
        outlinedIcon("BellOutline") {
            moveTo(6f, 8.5f); curveTo(6f, 5.2f, 8.7f, 2.5f, 12f, 2.5f); curveTo(15.3f, 2.5f, 18f, 5.2f, 18f, 8.5f); curveTo(18f, 14.2f, 20.5f, 16.2f, 20.5f, 17f); lineTo(3.5f, 17f); curveTo(3.5f, 16.2f, 6f, 14.2f, 6f, 8.5f); close()
            moveTo(10.3f, 20.2f); curveTo(10.8f, 21.1f, 11.4f, 21.5f, 12f, 21.5f); curveTo(12.6f, 21.5f, 13.2f, 21.1f, 13.7f, 20.2f)
        }
    }

    val PawOutline: ImageVector by lazy {
        outlinedIcon("PawOutline") {
            moveTo(4.5f, 9.5f); curveTo(3.2f, 9.5f, 2.3f, 10.6f, 2.5f, 11.9f); curveTo(2.7f, 13.1f, 3.7f, 14f, 4.9f, 13.8f); curveTo(6.1f, 13.6f, 6.8f, 12.5f, 6.6f, 11.3f); curveTo(6.4f, 10.2f, 5.5f, 9.5f, 4.5f, 9.5f); close()
            moveTo(9.2f, 5.2f); curveTo(7.9f, 5.2f, 7f, 6.3f, 7f, 7.6f); curveTo(7f, 8.9f, 7.9f, 9.9f, 9.2f, 9.9f); curveTo(10.5f, 9.9f, 11.3f, 8.9f, 11.3f, 7.6f); curveTo(11.3f, 6.3f, 10.5f, 5.2f, 9.2f, 5.2f); close()
            moveTo(14.8f, 5.2f); curveTo(13.5f, 5.2f, 12.7f, 6.3f, 12.7f, 7.6f); curveTo(12.7f, 8.9f, 13.5f, 9.9f, 14.8f, 9.9f); curveTo(16.1f, 9.9f, 17f, 8.9f, 17f, 7.6f); curveTo(17f, 6.3f, 16.1f, 5.2f, 14.8f, 5.2f); close()
            moveTo(19.5f, 9.5f); curveTo(18.5f, 9.5f, 17.6f, 10.2f, 17.4f, 11.3f); curveTo(17.2f, 12.5f, 17.9f, 13.6f, 19.1f, 13.8f); curveTo(20.3f, 14f, 21.3f, 13.1f, 21.5f, 11.9f); curveTo(21.7f, 10.6f, 20.8f, 9.5f, 19.5f, 9.5f); close()
            moveTo(16.8f, 15.2f); curveTo(15.6f, 13.5f, 13.9f, 12.8f, 12f, 12.8f); curveTo(10.1f, 12.8f, 8.4f, 13.5f, 7.2f, 15.2f); curveTo(5.8f, 17.1f, 6.4f, 19.9f, 8.6f, 20.4f); curveTo(9.8f, 20.7f, 10.9f, 20.2f, 12f, 20.2f); curveTo(13.1f, 20.2f, 14.2f, 20.7f, 15.4f, 20.4f); curveTo(17.6f, 19.9f, 18.2f, 17.1f, 16.8f, 15.2f); close()
        }
    }

    val WalletOutline: ImageVector by lazy {
        outlinedIcon("WalletOutline") {
            moveTo(3f, 7f); curveTo(3f, 5.3f, 4.3f, 4f, 6f, 4f); lineTo(18f, 4f); curveTo(19.1f, 4f, 20f, 4.9f, 20f, 6f); lineTo(20f, 7f)
            moveTo(3f, 7f); lineTo(19f, 7f); curveTo(20.1f, 7f, 21f, 7.9f, 21f, 9f); lineTo(21f, 18f); curveTo(21f, 19.1f, 20.1f, 20f, 19f, 20f); lineTo(5f, 20f); curveTo(3.9f, 20f, 3f, 19.1f, 3f, 18f); lineTo(3f, 7f); close()
            moveTo(16f, 12f); lineTo(21f, 12f); lineTo(21f, 15f); lineTo(16f, 15f); curveTo(15.2f, 15f, 14.5f, 14.3f, 14.5f, 13.5f); curveTo(14.5f, 12.7f, 15.2f, 12f, 16f, 12f); close()
        }
    }

    val TrendingUp: ImageVector by lazy {
        outlinedIcon("TrendingUp") {
            moveTo(3f, 17f); lineTo(9f, 11f); lineTo(13f, 15f); lineTo(21f, 7f)
            moveTo(15f, 7f); lineTo(21f, 7f); lineTo(21f, 13f)
        }
    }

    val TrendingDown: ImageVector by lazy {
        outlinedIcon("TrendingDown") {
            moveTo(3f, 7f); lineTo(9f, 13f); lineTo(13f, 9f); lineTo(21f, 17f)
            moveTo(15f, 17f); lineTo(21f, 17f); lineTo(21f, 11f)
        }
    }

    val HeartOutline: ImageVector by lazy {
        outlinedIcon("HeartOutline") {
            moveTo(12f, 20.5f); curveTo(12f, 20.5f, 3.5f, 15f, 3.5f, 9f); curveTo(3.5f, 6.2f, 5.7f, 4f, 8.2f, 4f); curveTo(9.9f, 4f, 11.3f, 4.9f, 12f, 6.2f); curveTo(12.7f, 4.9f, 14.1f, 4f, 15.8f, 4f); curveTo(18.3f, 4f, 20.5f, 6.2f, 20.5f, 9f); curveTo(20.5f, 15f, 12f, 20.5f, 12f, 20.5f); close()
        }
    }

    val HeartPulse: ImageVector by lazy {
        outlinedIcon("HeartPulse") {
            moveTo(12f, 20.5f); curveTo(12f, 20.5f, 3.5f, 15f, 3.5f, 9f); curveTo(3.5f, 6.2f, 5.7f, 4f, 8.2f, 4f); curveTo(9.9f, 4f, 11.3f, 4.9f, 12f, 6.2f); curveTo(12.7f, 4.9f, 14.1f, 4f, 15.8f, 4f); curveTo(18.3f, 4f, 20.5f, 6.2f, 20.5f, 9f); curveTo(20.5f, 15f, 12f, 20.5f, 12f, 20.5f); close()
            moveTo(6.5f, 11.5f); lineTo(9.5f, 11.5f); lineTo(11f, 8.5f); lineTo(13f, 14f); lineTo(14.5f, 11.5f); lineTo(17.5f, 11.5f)
        }
    }

    val Sprout: ImageVector by lazy {
        outlinedIcon("Sprout") {
            moveTo(12f, 21f); lineTo(12f, 10f)
            moveTo(12f, 11f); curveTo(12f, 6.8f, 15.2f, 4f, 20f, 4f); curveTo(20f, 8.8f, 17.2f, 11.8f, 12f, 11f); close()
            moveTo(12f, 14f); curveTo(12f, 10.2f, 8.8f, 7.5f, 4f, 7.5f); curveTo(4f, 12.2f, 6.8f, 14.8f, 12f, 14f); close()
        }
    }

    val BarChart: ImageVector by lazy {
        outlinedIcon("BarChart") {
            moveTo(4f, 20f); lineTo(20f, 20f)
            moveTo(6f, 20f); lineTo(6f, 13f); lineTo(9.5f, 13f); lineTo(9.5f, 20f)
            moveTo(11.2f, 20f); lineTo(11.2f, 8f); lineTo(14.7f, 8f); lineTo(14.7f, 20f)
            moveTo(16.4f, 20f); lineTo(16.4f, 4.5f); lineTo(19.5f, 4.5f); lineTo(19.5f, 20f)
        }
    }

    val Bot: ImageVector by lazy {
        outlinedIcon("Bot") {
            moveTo(12f, 3f); lineTo(12f, 7f)
            moveTo(5f, 7f); lineTo(19f, 7f); curveTo(20.1f, 7f, 21f, 7.9f, 21f, 9f); lineTo(21f, 18f); curveTo(21f, 19.1f, 20.1f, 20f, 19f, 20f); lineTo(5f, 20f); curveTo(3.9f, 20f, 3f, 19.1f, 3f, 18f); lineTo(3f, 9f); curveTo(3f, 7.9f, 3.9f, 7f, 5f, 7f); close()
            moveTo(9f, 13f); lineTo(9f, 13.5f)
            moveTo(15f, 13f); lineTo(15f, 13.5f)
            moveTo(9f, 16.5f); lineTo(15f, 16.5f)
            moveTo(2f, 13f); lineTo(3f, 13f)
            moveTo(21f, 13f); lineTo(22f, 13f)
        }
    }

    val Egg: ImageVector by lazy {
        outlinedIcon("Egg") {
            moveTo(12f, 2.5f); curveTo(7.8f, 2.5f, 5f, 9.2f, 5f, 14f); curveTo(5f, 18.2f, 8.1f, 21.5f, 12f, 21.5f); curveTo(15.9f, 21.5f, 19f, 18.2f, 19f, 14f); curveTo(19f, 9.2f, 16.2f, 2.5f, 12f, 2.5f); close()
        }
    }

    val Milk: ImageVector by lazy {
        outlinedIcon("Milk") {
            moveTo(8.5f, 3f); lineTo(15.5f, 3f)
            moveTo(9.5f, 3f); lineTo(9.5f, 7f); lineTo(6.8f, 10.2f); lineTo(6.8f, 19.5f); curveTo(6.8f, 20.6f, 7.7f, 21.5f, 8.8f, 21.5f); lineTo(15.2f, 21.5f); curveTo(16.3f, 21.5f, 17.2f, 20.6f, 17.2f, 19.5f); lineTo(17.2f, 10.2f); lineTo(14.5f, 7f); lineTo(14.5f, 3f)
            moveTo(7f, 14.5f); curveTo(9.5f, 13.5f, 14.5f, 15.5f, 17f, 14.5f)
        }
    }

    val Wheat: ImageVector by lazy {
        outlinedIcon("Wheat") {
            moveTo(3f, 21f); lineTo(20f, 4f)
            moveTo(10f, 14f); curveTo(7f, 14f, 6f, 11f, 7f, 9f); curveTo(9f, 8f, 12f, 9f, 12f, 12f)
            moveTo(14f, 10f); curveTo(14f, 7f, 17f, 6f, 19f, 7f); curveTo(20f, 9f, 19f, 12f, 16f, 12f)
            moveTo(10f, 14f); curveTo(10f, 17f, 13f, 18f, 15f, 17f); curveTo(16f, 15f, 15f, 12f, 12f, 12f)
        }
    }

    val Baby: ImageVector by lazy {
        outlinedIcon("Baby") {
            moveTo(12f, 3f); curveTo(7f, 3f, 3f, 7f, 3f, 12f); curveTo(3f, 17f, 7f, 21f, 12f, 21f); curveTo(17f, 21f, 21f, 17f, 21f, 12f); curveTo(21f, 7f, 17f, 3f, 12f, 3f); close()
            moveTo(9f, 11f); lineTo(9f, 11.5f)
            moveTo(15f, 11f); lineTo(15f, 11.5f)
            moveTo(9.5f, 15f); curveTo(10.5f, 16.5f, 13.5f, 16.5f, 14.5f, 15f)
            moveTo(12f, 3f); curveTo(11f, 4.5f, 11.5f, 6f, 13f, 6f)
        }
    }

    val Pill: ImageVector by lazy {
        outlinedIcon("Pill") {
            moveTo(10.5f, 4.5f); curveTo(12.2f, 2.8f, 15f, 2.8f, 16.8f, 4.5f); lineTo(19.5f, 7.2f); curveTo(21.2f, 9f, 21.2f, 11.8f, 19.5f, 13.5f); lineTo(13.5f, 19.5f); curveTo(11.8f, 21.2f, 9f, 21.2f, 7.2f, 19.5f); lineTo(4.5f, 16.8f); curveTo(2.8f, 15f, 2.8f, 12.2f, 4.5f, 10.5f); close()
            moveTo(8.5f, 8.5f); lineTo(15.5f, 15.5f)
        }
    }

    val Wifi: ImageVector by lazy {
        outlinedIcon("Wifi") {
            moveTo(3f, 9f); curveTo(8f, 4.5f, 16f, 4.5f, 21f, 9f)
            moveTo(6.5f, 12.8f); curveTo(9.5f, 10f, 14.5f, 10f, 17.5f, 12.8f)
            moveTo(10f, 16.4f); curveTo(11.2f, 15.4f, 12.8f, 15.4f, 14f, 16.4f)
            moveTo(12f, 19.5f); lineTo(12f, 19.6f)
        }
    }

    val WifiOff: ImageVector by lazy {
        outlinedIcon("WifiOff") {
            moveTo(3f, 3f); lineTo(21f, 21f)
            moveTo(3f, 9f); curveTo(4.8f, 7.4f, 6.8f, 6.3f, 9f, 5.8f)
            moveTo(14.5f, 5.7f); curveTo(16.9f, 6.2f, 19.1f, 7.3f, 21f, 9f)
            moveTo(6.5f, 12.8f); curveTo(8f, 11.4f, 9.8f, 10.7f, 11.5f, 10.6f)
            moveTo(10f, 16.4f); curveTo(11.2f, 15.4f, 12.8f, 15.4f, 14f, 16.4f)
            moveTo(12f, 19.5f); lineTo(12f, 19.6f)
        }
    }
}
