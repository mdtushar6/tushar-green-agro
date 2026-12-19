package com.goatfarm.manager

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color as AndroidColor
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.RadioButton
import androidx.compose.material3.ScrollableTabRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import kotlinx.coroutines.launch

@Composable
fun QrCodeCanvas(content: String, sizeDp: Int = 88) {
    val bitmap = remember(content) {
        runCatching {
            val matrix = QRCodeWriter().encode(content, BarcodeFormat.QR_CODE, 256, 256)
            val bmp = Bitmap.createBitmap(matrix.width, matrix.height, Bitmap.Config.ARGB_8888)
            for (x in 0 until matrix.width) {
                for (y in 0 until matrix.height) {
                    bmp.setPixel(x, y, if (matrix[x, y]) AndroidColor.BLACK else AndroidColor.WHITE)
                }
            }
            bmp
        }.getOrNull()
    }
    if (bitmap != null) {
        Image(
            bitmap = bitmap.asImageBitmap(),
            contentDescription = "QR $content",
            modifier = Modifier
                .size(sizeDp.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(Color.White)
                .padding(4.dp)
        )
    }
}

@Composable
fun FarmBrandEmblem(sizeDp: Int = 40) {
    val corner = (sizeDp * 0.26f).dp
    Canvas(
        modifier = Modifier
            .size(sizeDp.dp)
            .clip(RoundedCornerShape(corner))
            .border(1.dp, Color(0xFFD4AF37).copy(alpha = 0.38f), RoundedCornerShape(corner))
    ) {
        val w = size.width
        val h = size.height
        // Match 108dp adaptive icon coordinates mapped cleanly across 18..90 crop box
        fun sx(x: Float) = ((x - 18f) / 72f) * w
        fun sy(y: Float) = ((y - 18f) / 72f) * h

        // Rich Forest -> Teal -> Midnight Navy background gradient
        drawRect(
            brush = Brush.linearGradient(
                colors = listOf(Color(0xFF064E3B), Color(0xFF00695C), Color(0xFF0B1924)),
                start = Offset.Zero,
                end = Offset(w, h)
            )
        )

        // Subtle sunrise glow behind crest
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0xFFD4AF37).copy(alpha = 0.26f), Color.Transparent),
                center = Offset(sx(67.8f), sy(34.4f)),
                radius = w * 0.38f
            ),
            center = Offset(sx(67.8f), sy(34.4f)),
            radius = w * 0.38f
        )

        // Sunrise Gold (#D4AF37) Orbit Crest
        val orbit = Path().apply {
            moveTo(sx(56.2f), sy(30.2f))
            cubicTo(sx(63.6f), sy(25.5f), sx(73.6f), sy(27.8f), sx(77.8f), sy(35.4f))
            cubicTo(sx(73.0f), sy(29.9f), sx(63.6f), sy(28.3f), sx(56.7f), sy(31.8f))
            close()
        }
        drawPath(orbit, color = Color(0xFFD4AF37))
        drawCircle(
            color = Color(0xFFD4AF37),
            radius = (4.0f / 72f) * w,
            center = Offset(sx(67.8f), sy(34.4f))
        )

        // Emerald Agro Leaf (#10B981)
        val leaf = Path().apply {
            moveTo(sx(25.0f), sy(67.8f))
            cubicTo(sx(27.0f), sy(44.8f), sx(39.8f), sy(27.4f), sx(59.2f), sy(23.5f))
            cubicTo(sx(57.6f), sy(43.8f), sx(47.0f), sy(61.4f), sx(30.0f), sy(69.4f))
            close()
        }
        drawPath(leaf, color = Color(0xFF10B981))

        // Crisp Leaf Midrib (#FFFFFF)
        val vein = Path().apply {
            moveTo(sx(29.4f), sy(65.9f))
            cubicTo(sx(38.2f), sy(54.6f), sx(46.8f), sy(42.7f), sx(55.3f), sy(29.0f))
            cubicTo(sx(47.7f), sy(43.4f), sx(39.4f), sy(55.5f), sx(31.0f), sy(67.0f))
            close()
        }
        drawPath(vein, color = Color.White.copy(alpha = 0.92f))

        // Rear Cattle Silhouette (Soft Mint)
        val cattle = Path().apply {
            moveTo(sx(47.9f), sy(67.3f))
            lineTo(sx(48.6f), sy(55.2f))
            cubicTo(sx(49.1f), sy(49.4f), sx(52.3f), sy(44.8f), sx(57.4f), sy(42.7f))
            cubicTo(sx(56.7f), sy(39.2f), sx(57.8f), sy(36.0f), sx(60.6f), sy(34.6f))
            cubicTo(sx(59.7f), sy(37.4f), sx(60.4f), sy(39.7f), sx(62.3f), sy(41.1f))
            cubicTo(sx(65.1f), sy(40.9f), sx(68.1f), sy(42.0f), sx(69.9f), sy(44.1f))
            lineTo(sx(71.8f), sy(46.9f))
            cubicTo(sx(72.3f), sy(48.3f), sx(71.3f), sy(50.1f), sx(69.5f), sy(50.6f))
            lineTo(sx(66.2f), sy(51.1f))
            lineTo(sx(65.8f), sy(67.3f))
            close()
        }
        drawPath(cattle, color = Color(0xFFD1FAE5).copy(alpha = 0.36f))

        // Separation gap cut (#064E3B)
        val gap = Path().apply {
            moveTo(sx(52.5f), sy(67.5f))
            cubicTo(sx(53.4f), sy(56.8f), sx(57.1f), sy(48.5f), sx(64.8f), sy(45.3f))
            cubicTo(sx(58.5f), sy(49.4f), sx(54.9f), sy(57.3f), sx(54.1f), sy(67.5f))
            close()
        }
        drawPath(gap, color = Color(0xFF064E3B))

        // Primary White Goat Silhouette (#FFFFFF)
        val goat = Path().apply {
            moveTo(sx(54.1f), sy(67.3f))
            cubicTo(sx(54.4f), sy(57.8f), sx(57.1f), sy(52.0f), sx(61.5f), sy(48.8f))
            cubicTo(sx(60.1f), sy(44.3f), sx(61.8f), sy(39.4f), sx(65.8f), sy(37.6f))
            cubicTo(sx(63.9f), sy(41.1f), sx(64.1f), sy(44.4f), sx(65.8f), sy(46.5f))
            cubicTo(sx(67.6f), sy(46.2f), sx(69.5f), sy(46.5f), sx(71.1f), sy(47.4f))
            cubicTo(sx(73.9f), sy(45.3f), sx(76.9f), sy(45.3f), sx(78.3f), sy(46.5f))
            cubicTo(sx(76.7f), sy(48.8f), sx(75.2f), sy(50.1f), sx(73.9f), sy(50.8f))
            lineTo(sx(78.5f), sy(53.9f))
            cubicTo(sx(79.5f), sy(54.6f), sx(79.5f), sy(55.9f), sx(78.5f), sy(57.1f))
            lineTo(sx(76.0f), sy(59.4f))
            cubicTo(sx(74.8f), sy(60.3f), sx(73.2f), sy(60.1f), sx(72.0f), sy(59.2f))
            cubicTo(sx(72.5f), sy(60.6f), sx(72.0f), sy(62.0f), sx(70.8f), sy(62.9f))
            lineTo(sx(71.3f), sy(67.3f))
            close()
        }
        drawPath(goat, color = Color.White)

        // Eye cutout
        drawCircle(
            color = Color(0xFF064E3B),
            radius = (1.0f / 72f) * w,
            center = Offset(sx(72.0f), sy(52.4f))
        )

        // Premium Gold tapered horizon bridge
        val horizon = Path().apply {
            moveTo(sx(27.3f), sy(74.5f))
            quadraticTo(sx(53.5f), sy(68.0f), sx(79.7f), sy(74.5f))
            quadraticTo(sx(53.5f), sy(70.5f), sx(27.3f), sy(74.5f))
            close()
        }
        drawPath(horizon, color = Color(0xFFD4AF37))
    }
}

@Composable
fun SetupWizardDialog(
    state: AndroidFarmUiState,
    onComplete: (String, String, String, String) -> Unit,
    onSkip: () -> Unit
) {
    val bn = state.language == AppLanguage.BN
    val active = state.farms.firstOrNull { it.id == state.activeFarmId }
    var farmName by remember { mutableStateOf(active?.name ?: "Tushar Green Agro") }
    var ownerName by remember { mutableStateOf(active?.ownerName ?: "Tushar") }
    var address by remember { mutableStateOf(active?.address ?: "Bangladesh") }
    var phone by remember { mutableStateOf(active?.phone ?: "") }
    val fieldColors = OutlinedTextFieldDefaults.colors(
        unfocusedContainerColor = MaterialTheme.colorScheme.background,
        focusedContainerColor = MaterialTheme.colorScheme.background,
        unfocusedBorderColor = MaterialTheme.colorScheme.outline,
        focusedBorderColor = MaterialTheme.colorScheme.primary
    )

    Dialog(onDismissRequest = onSkip, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 18.dp)
                .imePadding(),
            shape = RoundedCornerShape(24.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
        ) {
            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.weight(1f).padding(end = 8.dp)
                    ) {
                        FarmBrandEmblem(sizeDp = 36)
                        Text(
                            text = if (bn) "খামার সেটআপ উইজার্ড" else "Farm Setup Wizard",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            maxLines = 2
                        )
                    }
                    OutlinedButton(
                        onClick = onSkip,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                    ) {
                        Text(if (bn) "এড়িয়ে যান" else "Skip", fontSize = 12.sp, maxLines = 1, softWrap = false)
                    }
                }
                Text(
                    text = if (bn) "কোনো লগইন বা API Key ছাড়াই সম্পূর্ণ অফলাইনে আপনার খামার শুরু করুন।"
                    else "Start your farm offline with zero mandatory login or API keys.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                OutlinedTextField(value = farmName, onValueChange = { farmName = it }, label = { Text(if (bn) "খামারের নাম" else "Farm Name") }, shape = RoundedCornerShape(12.dp), colors = fieldColors, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = ownerName, onValueChange = { ownerName = it }, label = { Text(if (bn) "মালিকের নাম" else "Owner Name") }, shape = RoundedCornerShape(12.dp), colors = fieldColors, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = phone, onValueChange = { phone = it }, label = { Text(if (bn) "ফোন নম্বর (ঐচ্ছিক)" else "Phone (Optional)") }, shape = RoundedCornerShape(12.dp), colors = fieldColors, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = address, onValueChange = { address = it }, label = { Text(if (bn) "ঠিকানা" else "Address") }, shape = RoundedCornerShape(12.dp), colors = fieldColors, singleLine = true, modifier = Modifier.fillMaxWidth())
                Button(
                    onClick = { onComplete(farmName, ownerName, address, phone) },
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = FarmPalette.Primary, contentColor = Color.White)
                ) {
                    Text(if (bn) "খামার শুরু করুন →" else "Launch Farm →", fontWeight = FontWeight.Bold, fontSize = 14.5.sp)
                }
            }
        }
    }
}

@Composable
fun QuickAddDialog(
    bn: Boolean,
    onJumpTab: (Int) -> Unit,
    onDismiss: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (bn) "দ্রুত যোগ করুন (Quick Add)" else "Quick Add Record") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = { onJumpTab(1); onDismiss() }, modifier = Modifier.fillMaxWidth()) {
                    Text(if (bn) "+ নতুন পশু / প্রজাতি" else "+ New Animal")
                }
                Button(onClick = { onJumpTab(2); onDismiss() }, modifier = Modifier.fillMaxWidth()) {
                    Text(if (bn) "+ আয় / ব্যয় হিসাব" else "+ Finance Transaction")
                }
                OutlinedButton(onClick = { onJumpTab(3); onDismiss() }, modifier = Modifier.fillMaxWidth()) {
                    Text(if (bn) "+ AI পরামর্শক ও ওয়েদার" else "+ AI Advisor & Weather")
                }
                OutlinedButton(onClick = { onJumpTab(4); onDismiss() }, modifier = Modifier.fillMaxWidth()) {
                    Text(if (bn) "+ নিরাপত্তা, PIN ও সেটিংস" else "+ Security, PIN & Settings")
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text(if (bn) "বন্ধ" else "Close") }
        }
    )
}

@Composable
fun AppLockOverlay(
    state: AndroidFarmUiState,
    onUnlock: (String) -> Boolean,
    onRecoverClick: () -> Unit
) {
    val bn = state.language == AppLanguage.BN
    var pin by remember { mutableStateOf("") }
    var showPin by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .systemBarsPadding()
            .imePadding()
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Card(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                FarmBrandEmblem(sizeDp = 56)
                Text(if (bn) "Tushar Green Agro লক করা আছে" else "Tushar Green Agro Locked", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                Text(if (bn) "প্রবেশ করতে আপনার ${state.pinLength}-সংখ্যার Master Security PIN দিন।" else "Enter your ${state.pinLength}-digit Master Security PIN.")
                OutlinedTextField(
                    value = pin,
                    onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) pin = it },
                    label = { Text(if (bn) "Security PIN" else "Security PIN") },
                    visualTransformation = if (showPin) VisualTransformation.None else PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                    modifier = Modifier.fillMaxWidth()
                )
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                    Checkbox(checked = showPin, onCheckedChange = { showPin = it })
                    Text(if (bn) "PIN দেখুন" else "Show PIN")
                }
                if (state.pinLockoutRemainingSec > 0) {
                    Text(
                        if (bn) "অনেকবার ভুল চেষ্টা। ${state.pinLockoutRemainingSec} সেকেন্ড অপেক্ষা করুন।"
                        else "Too many attempts. Wait ${state.pinLockoutRemainingSec}s.",
                        color = MaterialTheme.colorScheme.error,
                        fontWeight = FontWeight.Bold
                    )
                } else if (state.pinErrorMsg.isNotBlank()) {
                    Text(state.pinErrorMsg, color = MaterialTheme.colorScheme.error)
                }
                Button(
                    onClick = {
                        if (onUnlock(pin)) pin = ""
                    },
                    enabled = state.pinLockoutRemainingSec == 0L && (pin.length == 4 || pin.length == 6),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(if (bn) "আনলক করুন" else "Unlock")
                }
                TextButton(onClick = onRecoverClick) {
                    Text(if (bn) "PIN ভুলে গেছেন? রিকভার করুন" else "Forgot PIN? Recover")
                }
            }
        }
    }
}

@Composable
fun PinSecurityDialog(
    state: AndroidFarmUiState,
    onDismiss: () -> Unit,
    onCreatePin: (String, String, String) -> Unit,
    onAckBackup: () -> Unit,
    onVerifyPin: (String) -> Unit,
    onRecoverPin: (String, String) -> Unit,
    onSwitchMode: (PinModalMode) -> Unit
) {
    if (state.pinModalMode == PinModalMode.NONE) return
    val bn = state.language == AppLanguage.BN
    var showPin by remember(state.pinModalMode) { mutableStateOf(false) }

    when (state.pinModalMode) {
        PinModalMode.CREATE -> {
            var pinLength by remember { mutableIntStateOf(4) }
            var newPin by remember { mutableStateOf("") }
            var confirmPin by remember { mutableStateOf("") }
            var question by remember { mutableStateOf("") }
            var answer by remember { mutableStateOf("") }
            val matches = newPin.length == pinLength && newPin == confirmPin

            AlertDialog(
                onDismissRequest = onDismiss,
                title = {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(FarmIcons.Shield, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                        Text("Create Security PIN")
                    }
                },
                text = {
                    Column(
                        modifier = Modifier
                            .heightIn(max = 380.dp)
                            .verticalScroll(rememberScrollState())
                            .imePadding(),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            if (bn) "আপনার খামারের তথ্য সুরক্ষিত রাখুন। Edit ও Delete-এর জন্য প্রথমবার একটি Master PIN তৈরি বাধ্যতামূলক।"
                            else "Protect your farm records. First Edit/Delete requires setting a Master PIN."
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            FilterChip(selected = pinLength == 4, onClick = { pinLength = 4; newPin = ""; confirmPin = "" }, label = { Text("4 Digits") })
                            FilterChip(selected = pinLength == 6, onClick = { pinLength = 6; newPin = ""; confirmPin = "" }, label = { Text("6 Digits") })
                        }
                        OutlinedTextField(
                            value = newPin,
                            onValueChange = { if (it.length <= pinLength && it.all(Char::isDigit)) newPin = it },
                            label = { Text(if (bn) "নতুন PIN ($pinLength সংখ্যা)" else "New PIN ($pinLength digits)") },
                            visualTransformation = if (showPin) VisualTransformation.None else PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = confirmPin,
                            onValueChange = { if (it.length <= pinLength && it.all(Char::isDigit)) confirmPin = it },
                            label = { Text(if (bn) "PIN আবার দিন" else "Confirm PIN") },
                            visualTransformation = if (showPin) VisualTransformation.None else PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                            modifier = Modifier.fillMaxWidth()
                        )
                        if (confirmPin.isNotEmpty()) {
                            Text(
                                if (matches) (if (bn) "✓ PIN মিলেছে" else "✓ PINs match") else (if (bn) "PIN মেলেনি" else "PINs do not match"),
                                color = if (matches) Color(0xFF16A34A) else MaterialTheme.colorScheme.error,
                                style = MaterialTheme.typography.bodySmall
                            )
                        }
                        OutlinedTextField(
                            value = question,
                            onValueChange = { question = it },
                            label = { Text(if (bn) "রিকভারি প্রশ্ন (ঐচ্ছিক)" else "Recovery Question (Optional)") },
                            modifier = Modifier.fillMaxWidth()
                        )
                        if (question.isNotBlank()) {
                            OutlinedTextField(
                                value = answer,
                                onValueChange = { answer = it },
                                label = { Text(if (bn) "রিকভারি উত্তর" else "Recovery Answer") },
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Checkbox(checked = showPin, onCheckedChange = { showPin = it })
                            Text(if (bn) "PIN দেখুন" else "Show PIN")
                        }
                        if (state.pinErrorMsg.isNotBlank()) {
                            Text(state.pinErrorMsg, color = MaterialTheme.colorScheme.error)
                        }
                    }
                },
                confirmButton = {
                    Button(onClick = { onCreatePin(newPin, question, answer) }, enabled = matches) {
                        Text("Save Security PIN")
                    }
                },
                dismissButton = {
                    TextButton(onClick = onDismiss) { Text(if (bn) "বাতিল" else "Cancel") }
                }
            )
        }

        PinModalMode.RECOVERY_SAVED -> {
            AlertDialog(
                onDismissRequest = onAckBackup,
                title = { Text(if (bn) "ব্যাকআপ রিকভারি কোড সংরক্ষণ করুন" else "Save Backup Recovery Code") },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            if (bn) "PIN ভুলে গেলে এই কোড ব্যবহার করে নতুন PIN সেট করতে পারবেন:"
                            else "Store this recovery code safely in case you forget your PIN:"
                        )
                        Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)) {
                            Text(
                                state.generatedBackupCode,
                                modifier = Modifier.padding(14.dp),
                                fontWeight = FontWeight.Bold,
                                style = MaterialTheme.typography.titleMedium
                            )
                        }
                    }
                },
                confirmButton = {
                    Button(onClick = onAckBackup) { Text(if (bn) "লিখে রেখেছি, এগিয়ে যান" else "Saved, Continue") }
                }
            )
        }

        PinModalMode.VERIFY -> {
            var pin by remember { mutableStateOf("") }
            AlertDialog(
                onDismissRequest = onDismiss,
                title = {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(
                            FarmIcons.Lock,
                            contentDescription = null,
                            tint = if (state.pinModalDestructive) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary
                        )
                        Text(if (bn) "Security PIN যাচাই করুন" else "Verify Security PIN")
                    }
                },
                text = {
                    Column(
                        modifier = Modifier
                            .heightIn(max = 360.dp)
                            .verticalScroll(rememberScrollState())
                            .imePadding(),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        if (state.pinModalActionLabel.isNotBlank()) {
                            Text(state.pinModalActionLabel, fontWeight = FontWeight.SemiBold)
                        }
                        Text(
                            if (bn) "এই পরিবর্তন অনুমোদনের জন্য আপনার ${state.pinLength}-সংখ্যার Master PIN দিন।"
                            else "Enter your ${state.pinLength}-digit Master PIN to authorize."
                        )
                        OutlinedTextField(
                            value = pin,
                            onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) pin = it },
                            label = { Text("PIN") },
                            visualTransformation = if (showPin) VisualTransformation.None else PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                            modifier = Modifier.fillMaxWidth()
                        )
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Checkbox(checked = showPin, onCheckedChange = { showPin = it })
                            Text(if (bn) "PIN দেখুন" else "Show PIN")
                        }
                        if (state.pinLockoutRemainingSec > 0) {
                            Text(
                                if (bn) "ভুল চেষ্টার কারণে লক: ${state.pinLockoutRemainingSec} সেকেন্ড"
                                else "Locked for ${state.pinLockoutRemainingSec}s",
                                color = MaterialTheme.colorScheme.error,
                                fontWeight = FontWeight.Bold
                            )
                        } else if (state.pinErrorMsg.isNotBlank()) {
                            Text(state.pinErrorMsg, color = MaterialTheme.colorScheme.error)
                        }
                        TextButton(onClick = { onSwitchMode(PinModalMode.RECOVER) }) {
                            Text(if (bn) "PIN ভুলে গেছেন? রিকভার করুন" else "Forgot PIN? Recover")
                        }
                    }
                },
                confirmButton = {
                    Button(
                        onClick = { onVerifyPin(pin) },
                        enabled = state.pinLockoutRemainingSec == 0L && (pin.length == 4 || pin.length == 6),
                        colors = if (state.pinModalDestructive) ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error) else ButtonDefaults.buttonColors()
                    ) {
                        Text(if (bn) "যাচাই ও নিশ্চিত করুন" else "Verify & Confirm")
                    }
                },
                dismissButton = {
                    TextButton(onClick = onDismiss) { Text(if (bn) "বাতিল" else "Cancel") }
                }
            )
        }

        PinModalMode.RECOVER -> {
            var credential by remember { mutableStateOf("") }
            var newPin by remember { mutableStateOf("") }
            var confirmPin by remember { mutableStateOf("") }
            val valid = credential.isNotBlank() && (newPin.length == 4 || newPin.length == 6) && newPin == confirmPin

            AlertDialog(
                onDismissRequest = onDismiss,
                title = { Text(if (bn) "Security PIN রিকভার করুন" else "Recover Security PIN") },
                text = {
                    Column(
                        modifier = Modifier
                            .heightIn(max = 380.dp)
                            .verticalScroll(rememberScrollState())
                            .imePadding(),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        if (state.hasRecoveryQuestion) {
                            Text("${if (bn) "প্রশ্ন:" else "Question:"} ${state.recoveryQuestion}", fontWeight = FontWeight.Medium)
                        }
                        OutlinedTextField(
                            value = credential,
                            onValueChange = { credential = it },
                            label = { Text(if (bn) "ব্যাকআপ কোড (TAF-XXXX-XXXX) অথবা উত্তর" else "Backup Code or Answer") },
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = newPin,
                            onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) newPin = it },
                            label = { Text(if (bn) "নতুন PIN (৪ বা ৬ সংখ্যা)" else "New PIN (4 or 6 digits)") },
                            visualTransformation = if (showPin) VisualTransformation.None else PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = confirmPin,
                            onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) confirmPin = it },
                            label = { Text(if (bn) "নতুন PIN আবার দিন" else "Confirm New PIN") },
                            visualTransformation = if (showPin) VisualTransformation.None else PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                            modifier = Modifier.fillMaxWidth()
                        )
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Checkbox(checked = showPin, onCheckedChange = { showPin = it })
                            Text(if (bn) "PIN দেখুন" else "Show PIN")
                        }
                        if (state.pinErrorMsg.isNotBlank()) {
                            Text(state.pinErrorMsg, color = MaterialTheme.colorScheme.error)
                        }
                    }
                },
                confirmButton = {
                    Button(onClick = { onRecoverPin(credential, newPin) }, enabled = valid) {
                        Text(if (bn) "PIN রিসেট করুন" else "Reset PIN")
                    }
                },
                dismissButton = {
                    TextButton(onClick = onDismiss) { Text(if (bn) "বাতিল" else "Cancel") }
                }
            )
        }
        PinModalMode.NONE -> Unit
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun DashboardScreen(
    state: AndroidFarmUiState,
    onRefreshWeather: () -> Unit = {},
    onOpenAnimalProfile: (String) -> Unit = {},
    onNavigateSection: (NavSection, Boolean) -> Unit = { _, _ -> },
    onOpenSpecies: (String, SpeciesCategory) -> Unit = { _, _ -> },
    onNavigateFarmHubTab: (FarmHubTab) -> Unit = {},
    onSwitchFarm: (String) -> Unit = {},
    onOpenScanner: () -> Unit = {},
    onQuickAdd: () -> Unit = {},
    onOpenConverter: () -> Unit = {}
) {
    val bn = state.language == AppLanguage.BN
    val dark = isFarmDarkTheme()
    val farmId = state.activeFarmId
    val activeFarm = remember(state.farms, farmId) { state.farms.firstOrNull { it.id == farmId } }
    val today = remember(state.currentInboxDateIso, state.reminderSettings.timezoneId) {
        state.currentInboxDateIso.ifBlank { SmartReminderEngine.todayIso(state.reminderSettings.timezoneId) }
    }
    val activeAnimals = remember(state.animals, farmId) {
        state.animals.filter { it.farmId == farmId && !it.archived && it.status != "sold" && it.status != "deceased" }
    }
    val farmFinance = remember(state.finance, farmId) { state.finance.filter { it.farmId == farmId } }
    val (income, expense) = remember(state.animals, state.finance, farmId) {
        FarmCalculators.calcFarmFinanceDeduplicated(state.animals, state.finance, farmId)
    }
    val todayIncome = remember(farmFinance, today) { farmFinance.filter { it.kind == "income" && it.date == today }.sumOf { it.amount } }
    val todayExpense = remember(farmFinance, today) { farmFinance.filter { it.kind == "expense" && it.date == today }.sumOf { it.amount } }
    val todayProfit = todayIncome - todayExpense
    val totalAssetValuation = remember(activeAnimals, income, expense) {
        activeAnimals.sumOf { maxOf(it.estimatedMarketValue, it.purchasePrice) } + (income - expense).coerceAtLeast(0.0)
    }

    val monthPrefix = remember(today) { today.take(7) }
    val monthIncome = remember(farmFinance, monthPrefix) { farmFinance.filter { it.kind == "income" && it.date.startsWith(monthPrefix) }.sumOf { it.amount } }
    val monthExpense = remember(farmFinance, monthPrefix) { farmFinance.filter { it.kind == "expense" && it.date.startsWith(monthPrefix) }.sumOf { it.amount } }
    val monthProfit = monthIncome - monthExpense

    val sickCount = remember(activeAnimals) { activeAnimals.count { it.status == "sick" } }
    val pregnantCount = remember(activeAnimals, state.breeding, farmId) {
        val fromAnimals = activeAnimals.filter { it.status == "pregnant" }.map { it.id }.toSet()
        val fromBreeding = state.breeding.filter { it.farmId == farmId && it.isPregnant }.map { it.damId }.toSet()
        (fromAnimals + fromBreeding).size
    }
    val newbornCount = remember(activeAnimals) {
        activeAnimals.count { val d = FarmCalculators.calcAgeDays(it.dob); d != null && d in 0..30 }
    }
    val todayMilkL = remember(state.productionLogs, farmId, today) {
        state.productionLogs.filter { it.farmId == farmId && it.type == "milk" && it.date == today }.sumOf { it.morningQty + it.eveningQty }
    }
    val todayEggs = remember(state.productionLogs, farmId, today) {
        state.productionLogs.filter { it.farmId == farmId && it.type == "eggs" && it.date == today }.sumOf { it.morningQty + it.eveningQty }.toInt()
    }
    val feedStockKg = remember(state.inventory, farmId) {
        state.inventory.filter { it.farmId == farmId && it.category.equals("Feed", true) }.sumOf { it.quantity }
    }
    val medicineStockCount = remember(state.inventory, farmId) {
        state.inventory.count { it.farmId == farmId && (it.category.equals("Medicine", true) || it.category.equals("Vaccine", true)) }
    }

    val farmReminders = remember(state.reminderItems, farmId) { state.reminderItems.filter { it.farmId == farmId } }
    val inboxSummary = remember(farmReminders, activeAnimals, today) {
        SmartReminderEngine.buildDailyInboxSummary(farmReminders, activeAnimals, today)
    }
    val activeQuarantineCount = remember(state.quarantineRecords, farmId) {
        state.quarantineRecords.count { it.farmId == farmId && it.status != "CLEARED" }
    }
    val nextIdPreview = remember(state.animals, state.animalIdCounters) {
        AnimalIdentityGenerator.peekNextId("goat", state.animals, state.animalIdCounters)
    }
    val dailyFeedReq = remember(activeAnimals, state.speciesCatalog) {
        FarmCalculators.calcDailyFeedRequirement(activeAnimals, state.speciesCatalog)
    }
    val mgmtScore = remember(state.animals, farmId, state.vaccinations, state.vaccinationRecords, state.inventory, state.tasks, state.finance, state.pinConfigured, state.auditLogs) {
        val vacIds = state.vaccinations.filter { it.farmId == farmId }.map { it.animalId }.toSet() +
            state.vaccinationRecords.filter { it.farmId == farmId }.map { it.animalId }.toSet()
        FarmCalculators.calcFarmManagementScore(
            animals = state.animals,
            farmId = farmId,
            vaccinatedAnimalIds = vacIds,
            inventory = state.inventory,
            tasks = state.tasks,
            finance = state.finance,
            pinConfigured = state.pinConfigured,
            hasBackupOrAudit = state.auditLogs.isNotEmpty()
        )
    }

    var dateRangeIdx by remember { mutableIntStateOf(2) } // 0=Today, 1=7d, 2=This Month, 3=This Year, 4=All
    val rangeMinDate = remember(dateRangeIdx, today) {
        when (dateRangeIdx) {
            0 -> today
            1 -> FarmCalculators.addDays(today, -6)
            2 -> "${today.take(7)}-01"
            3 -> "${today.take(4)}-01-01"
            else -> null
        }
    }
    val rangeIncome = remember(farmFinance, rangeMinDate) {
        farmFinance.filter { it.kind == "income" && (rangeMinDate == null || it.date >= rangeMinDate) }.sumOf { it.amount }
    }
    val rangeExpense = remember(farmFinance, rangeMinDate) {
        farmFinance.filter { it.kind == "expense" && (rangeMinDate == null || it.date >= rangeMinDate) }.sumOf { it.amount }
    }
    val monthlySeries = remember(state.finance, farmId, today) {
        FarmCalculators.calcMonthlyFinanceSeries(state.finance, farmId, today, 6)
    }
    val expenseSlices = remember(state.finance, farmId, rangeMinDate) {
        FarmCalculators.calcExpenseCategorySeries(state.finance, farmId, rangeMinDate)
    }

    val speciesRows = remember(state.speciesCatalog) { state.speciesCatalog.chunked(2) }
    val speciesStatsMap = remember(activeAnimals) {
        val m = HashMap<String, IntArray>() // [total, sick, male, female]
        for (a in activeAnimals) {
            val arr = m.getOrPut(a.speciesId) { IntArray(4) }
            arr[0]++
            if (a.status == "sick") arr[1]++
            if (a.gender.equals("male", true)) arr[2]++
            else if (a.gender.equals("female", true)) arr[3]++
        }
        m
    }

    var showFarmSwitcher by remember { mutableStateOf(false) }
    var scoreExpanded by remember { mutableStateOf(false) }

    val primaryTint = MaterialTheme.colorScheme.primary
    val greenTint = if (dark) FarmPalette.SuccessSoft else FarmPalette.Success
    val redTint = if (dark) FarmPalette.ErrorSoft else FarmPalette.Error
    val amberTint = if (dark) Color(0xFFFBBF24) else Color(0xFFD97706)
    val skyTint = if (dark) Color(0xFF38BDF8) else Color(0xFF0284C7)
    val tealTint = if (dark) Color(0xFF2DD4BF) else Color(0xFF0D9488)
    val yellowTint = if (dark) Color(0xFFFACC15) else Color(0xFFCA8A04)
    val purpleTint = if (dark) Color(0xFFA78BFA) else Color(0xFF7C3AED)

    fun fmtCount(n: Int): String = if (bn) FarmCalculators.toBengaliDigits(n.toString()) else n.toString()
    fun fmtTextNum(raw: String): String = if (bn) FarmCalculators.toBengaliDigits(raw) else raw

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .imePadding(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // 1. Clean Deep Emerald Gradient Hero Card (Matches Web Preview)
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(24.dp),
                colors = CardDefaults.cardColors(containerColor = Color.Transparent),
                elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Brush.linearGradient(listOf(FarmPalette.Primary, FarmPalette.PrimaryDark)))
                        .padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                            Text(
                                text = "Tushar Green Agro",
                                color = Color.White,
                                fontSize = 22.sp,
                                lineHeight = 27.sp,
                                fontWeight = FontWeight.ExtraBold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "Smart Farming, Better Future",
                                color = Color(0xFFDCFCE7).copy(alpha = 0.9f),
                                fontSize = 12.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(Color.White.copy(alpha = 0.14f))
                                .clickable { onNavigateSection(NavSection.NOTIFICATIONS, false) },
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(FarmIcons.BellOutline, contentDescription = "Reminders", tint = Color.White, modifier = Modifier.size(19.dp))
                            if (inboxSummary.pendingTodayCount + inboxSummary.overdueCount > 0) {
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.TopEnd)
                                        .padding(6.dp)
                                        .size(8.dp)
                                        .clip(CircleShape)
                                        .background(Color(0xFFEF4444))
                                )
                            }
                        }
                    }

                    Box {
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(Color.White.copy(alpha = 0.12f))
                                .clickable(enabled = state.farms.size > 1) { showFarmSwitcher = true }
                                .padding(horizontal = 10.dp, vertical = 5.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(FarmIcons.Sprout, contentDescription = null, tint = Color(0xFF86EFAC), modifier = Modifier.size(15.dp))
                            Text(
                                text = activeFarm?.name ?: "Tushar Green Agro",
                                color = Color.White,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            if (state.farms.size > 1) {
                                Icon(FarmIcons.KeyboardArrowDown, contentDescription = null, tint = Color(0xFFDCFCE7), modifier = Modifier.size(15.dp))
                            }
                        }
                        DropdownMenu(expanded = showFarmSwitcher, onDismissRequest = { showFarmSwitcher = false }) {
                            state.farms.forEach { f ->
                                DropdownMenuItem(
                                    text = { Text(f.name, fontWeight = if (f.id == farmId) FontWeight.Bold else FontWeight.Normal) },
                                    onClick = { showFarmSwitcher = false; onSwitchFarm(f.id) }
                                )
                            }
                        }
                    }

                    Text(
                        text = if (bn) "স্বাগতম, ${activeFarm?.ownerName ?: "Tushar"}" else "Welcome, ${activeFarm?.ownerName ?: "Tushar"}",
                        color = Color.White,
                        fontSize = 14.5.sp,
                        fontWeight = FontWeight.SemiBold
                    )

                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = if (bn) "খামারের মোট সম্পদমূল্য" else "Total Farm Asset Value",
                            color = Color(0xFFBBF7D0),
                            fontSize = 11.5.sp
                        )
                        Text(
                            text = FarmCalculators.formatBDTLocalized(totalAssetValuation, bn),
                            color = Color.White,
                            fontSize = 28.sp,
                            lineHeight = 33.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                    }
                }
            }
        }

        // 2. 12-Card 2-Column KPI Grid
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    DashboardKpiTile(Modifier.weight(1f).clickable { onNavigateSection(NavSection.ANIMALS, false) }, FarmIcons.PawOutline, primaryTint, fmtCount(activeAnimals.size), primaryTint, if (bn) "মোট পশু-পাখি" else "Total Livestock")
                    DashboardKpiTile(Modifier.weight(1f).clickable { onNavigateSection(NavSection.FINANCE, false) }, FarmIcons.TrendingUp, greenTint, FarmCalculators.formatBDTLocalized(todayIncome, bn), greenTint, if (bn) "আজকের আয়" else "Today Income")
                }
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    DashboardKpiTile(Modifier.weight(1f).clickable { onNavigateSection(NavSection.FINANCE, false) }, FarmIcons.TrendingDown, redTint, FarmCalculators.formatBDTLocalized(todayExpense, bn), redTint, if (bn) "আজকের ব্যয়" else "Today Expense")
                    val pTint = if (todayProfit >= 0) greenTint else redTint
                    DashboardKpiTile(Modifier.weight(1f).clickable { onNavigateSection(NavSection.FINANCE, false) }, FarmIcons.WalletOutline, pTint, FarmCalculators.formatBDTLocalized(todayProfit, bn), pTint, if (bn) "আজকের লাভ" else "Today Profit")
                }
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    val sTint = if (sickCount == 0) greenTint else redTint
                    DashboardKpiTile(Modifier.weight(1f).clickable { onNavigateSection(NavSection.HEALTH, false) }, FarmIcons.HeartPulse, sTint, fmtCount(sickCount), sTint, if (bn) "অসুস্থ পশু" else "Sick Animals")
                    DashboardKpiTile(Modifier.weight(1f).clickable { onNavigateSection(NavSection.BREEDING, false) }, FarmIcons.HeartOutline, amberTint, fmtCount(pregnantCount), amberTint, if (bn) "গর্ভবতী পশু" else "Pregnant")
                }
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    DashboardKpiTile(Modifier.weight(1f).clickable { onNavigateSection(NavSection.ANIMALS, false) }, FarmIcons.Baby, skyTint, fmtCount(newbornCount), skyTint, if (bn) "নতুন বাচ্চা" else "Newborns (30d)")
                    DashboardKpiTile(Modifier.weight(1f).clickable { onNavigateSection(NavSection.DAIRY, false) }, FarmIcons.Milk, tealTint, "${fmtTextNum(String.format("%.1f", todayMilkL))} ${if (bn) "লি." else "L"}", tealTint, if (bn) "দুধ উৎপাদন" else "Milk Today")
                }
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    DashboardKpiTile(Modifier.weight(1f).clickable { onNavigateSection(NavSection.EGG_HATCHERY, false) }, FarmIcons.Egg, yellowTint, "${fmtCount(todayEggs)} ${if (bn) "টি" else "pcs"}", yellowTint, if (bn) "ডিম উৎপাদন" else "Eggs Today")
                    DashboardKpiTile(Modifier.weight(1f).clickable { onNavigateSection(NavSection.INVENTORY, false) }, FarmIcons.Wheat, primaryTint, "${fmtTextNum(String.format("%.1f", feedStockKg))} ${if (bn) "কেজি" else "kg"}", primaryTint, if (bn) "খাদ্যের স্টক" else "Feed Stock")
                }
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    DashboardKpiTile(Modifier.weight(1f).clickable { onNavigateSection(NavSection.INVENTORY, false) }, FarmIcons.Pill, purpleTint, "${fmtCount(medicineStockCount)} ${if (bn) "টি" else "items"}", purpleTint, if (bn) "ওষুধের স্টক" else "Medicine Stock")
                    val mTint = if (monthProfit >= 0) greenTint else redTint
                    DashboardKpiTile(Modifier.weight(1f).clickable { onNavigateSection(NavSection.FINANCE, false) }, FarmIcons.BarChart, mTint, FarmCalculators.formatBDTLocalized(monthProfit, bn), mTint, if (bn) "মাসিক লাভ" else "Monthly Profit")
                }
            }
        }

        // 3. Farm Management Score Card
        item {
            val scoreBg = when {
                mgmtScore.totalScore < 60 -> if (dark) FarmPalette.DarkErrorContainer else FarmPalette.ErrorContainer
                mgmtScore.totalScore < 80 -> if (dark) FarmPalette.DarkWarningBg else FarmPalette.LightWarningBg
                else -> MaterialTheme.colorScheme.primaryContainer
            }
            val scoreInk = when {
                mgmtScore.totalScore < 60 -> redTint
                mgmtScore.totalScore < 80 -> amberTint
                else -> primaryTint
            }
            FarmCard(modifier = Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(12.dp))
                                .background(scoreBg)
                                .padding(horizontal = 12.dp, vertical = 8.dp)
                        ) {
                            Text(
                                text = "${fmtCount(mgmtScore.totalScore)} / 100",
                                color = scoreInk,
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 15.sp,
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (bn) "খামার ব্যবস্থাপনা স্কোর (Management Score)" else "Farm Management Score",
                                fontWeight = FontWeight.Bold,
                                style = MaterialTheme.typography.titleSmall
                            )
                            Text(
                                text = if (bn) "প্রোফাইল, টিকা, স্টক ও নিরাপত্তার ভিত্তিতে" else "Based on profiles, vaccines, stock & security",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                    OutlinedButton(
                        onClick = { scoreExpanded = !scoreExpanded },
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                    ) {
                        Text(
                            text = if (scoreExpanded) (if (bn) "বিশ্লেষণ লুকান" else "Hide Breakdown") else (if (bn) "বিশ্লেষণ ও পরামর্শ" else "Breakdown & Advice"),
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            softWrap = false
                        )
                    }
                    AnimatedVisibility(visible = scoreExpanded) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 4.dp)) {
                            mgmtScore.breakdown.forEach { cat ->
                                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text(if (bn) cat.labelBn else cat.labelEn, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Medium)
                                        Text("${fmtCount(cat.score)}/${fmtCount(cat.maxScore)}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    }
                                    LinearProgressIndicator(
                                        progress = { (cat.score.toFloat() / cat.maxScore.coerceAtLeast(1)).coerceIn(0f, 1f) },
                                        modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(3.dp)),
                                        color = scoreInk,
                                        trackColor = MaterialTheme.colorScheme.surfaceVariant
                                    )
                                }
                            }
                            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                            val recs = if (bn) mgmtScore.recommendationsBn else mgmtScore.recommendationsEn
                            recs.forEach { r ->
                                Text("• $r", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                    }
                }
            }
        }

        // 4. Smart Daily Farm Brief Card (Non-wrapping Button + Dark-mode-safe Advisory)
        item {
            FarmCard(modifier = Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            modifier = Modifier.weight(1f).padding(end = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(MaterialTheme.colorScheme.primaryContainer),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(FarmIcons.Sparkle, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.size(18.dp))
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = if (bn) "স্মার্ট দৈনিক সারসংক্ষেপ" else "Smart Daily Farm Brief",
                                    fontWeight = FontWeight.Bold,
                                    style = MaterialTheme.typography.titleMedium,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = fmtTextNum(SmartReminderEngine.formatDisplayDate(today)),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                        OutlinedButton(
                            onClick = { onNavigateSection(NavSection.NOTIFICATIONS, false) },
                            modifier = Modifier.wrapContentWidth(),
                            shape = RoundedCornerShape(10.dp),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.45f))
                        ) {
                            Text(
                                text = if (bn) "ইনবক্স খুলুন" else "Open Inbox",
                                color = MaterialTheme.colorScheme.primary,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(12.dp))
                                .background(MaterialTheme.colorScheme.surfaceVariant)
                                .clickable { onNavigateSection(NavSection.NOTIFICATIONS, false) }
                                .padding(10.dp)
                        ) {
                            Text(if (bn) "আজকের রিমাইন্ডার" else "Today Alerts", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(fmtCount(inboxSummary.pendingTodayCount), fontWeight = FontWeight.ExtraBold, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurface)
                        }
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(12.dp))
                                .background(MaterialTheme.colorScheme.surfaceVariant)
                                .clickable { onNavigateFarmHubTab(FarmHubTab.QUARANTINE) }
                                .padding(10.dp)
                        ) {
                            Text(if (bn) "কোয়ারেন্টাইন" else "Quarantine", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(fmtCount(activeQuarantineCount), fontWeight = FontWeight.ExtraBold, style = MaterialTheme.typography.titleMedium, color = if (activeQuarantineCount > 0) amberTint else greenTint)
                        }
                        val odBg = if (inboxSummary.overdueCount > 0) {
                            if (dark) FarmPalette.DarkErrorContainer else FarmPalette.ErrorContainer
                        } else MaterialTheme.colorScheme.primaryContainer
                        val odInk = if (inboxSummary.overdueCount > 0) redTint else primaryTint
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(12.dp))
                                .background(odBg)
                                .clickable { onNavigateSection(NavSection.NOTIFICATIONS, false) }
                                .padding(10.dp)
                        ) {
                            Text(if (bn) "মেয়াদোত্তীর্ণ" else "Overdue", style = MaterialTheme.typography.labelSmall, color = odInk, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(
                                text = if (inboxSummary.overdueCount == 0) (if (bn) "নেই ✓" else "0 ✓") else fmtCount(inboxSummary.overdueCount),
                                fontWeight = FontWeight.ExtraBold,
                                style = MaterialTheme.typography.titleMedium,
                                color = odInk
                            )
                        }
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (dark) FarmPalette.DarkWarningBg else FarmPalette.LightWarningBg)
                            .border(1.dp, if (dark) FarmPalette.DarkWarningBorder else FarmPalette.LightWarningBorder, RoundedCornerShape(12.dp))
                            .padding(10.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        Icon(FarmIcons.Shield, contentDescription = null, tint = amberTint, modifier = Modifier.size(17.dp))
                        Text(
                            text = if (bn) "পরামর্শ: AI কখনো নিজ থেকে ভ্যাকসিনের ডোজ বা চিকিৎসা নির্ধারণ করে না। অসুস্থতার লক্ষণ থাকলে রেজিস্টার্ড ভেটেরিনারি চিকিৎসকের পরামর্শ নিন।"
                            else "Advisory: Always confirm vaccine doses or treatment with a licensed veterinarian.",
                            style = MaterialTheme.typography.bodySmall,
                            color = if (dark) FarmPalette.DarkWarningInk else FarmPalette.LightWarningInk
                        )
                    }
                }
            }
        }

        // 5. Smart Animal ID Lookup Card
        item {
            SmartAnimalLookupCard(
                bn = bn,
                nextIdPreview = nextIdPreview,
                activeAnimals = activeAnimals,
                onNavigateAnimals = { onNavigateSection(NavSection.ANIMALS, false) },
                onOpenAnimalProfile = onOpenAnimalProfile,
                onOpenScanner = onOpenScanner
            )
        }

        // 6. Atmospheric Farm Pasture Banner
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(22.dp),
                colors = CardDefaults.cardColors(containerColor = FarmPalette.PrimaryDark),
                elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
            ) {
                Box(modifier = Modifier.fillMaxWidth()) {
                    Image(
                        painter = painterResource(id = R.drawable.tushar_farm_hero_banner),
                        contentDescription = "Tushar Green Agro pasture",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.matchParentSize()
                    )
                    Box(
                        modifier = Modifier
                            .matchParentSize()
                            .background(
                                Brush.linearGradient(
                                    colors = listOf(
                                        Color(0xE0074532),
                                        Color(0xB8075E45),
                                        Color(0x9900695C)
                                    )
                                )
                            )
                    )
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(Color.Black.copy(alpha = 0.35f))
                                .padding(horizontal = 10.dp, vertical = 4.dp)
                        ) {
                            Text(
                                text = if (bn) "পরবর্তী স্থায়ী আইডি: $nextIdPreview" else "Next Permanent ID: $nextIdPreview",
                                color = Color(0xFFDCFCE7),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                        Text(
                            text = if (bn) "দৈনিক চাহিদা: দানাদার ${fmtTextNum(String.format("%.1f", dailyFeedReq.dryFeedKg))} কেজি · ঘাস ${fmtTextNum(String.format("%.1f", dailyFeedReq.greenFodderKg))} কেজি"
                            else "Daily Need: Dry ${String.format("%.1f", dailyFeedReq.dryFeedKg)} kg · Green ${String.format("%.1f", dailyFeedReq.greenFodderKg)} kg",
                            color = Color(0xFFA7F3D0),
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Medium
                        )
                        Text(
                            text = if (bn) "স্মার্ট খামার ও ডিজিটাল পশু প্রোফাইল" else "Smart Livestock & Digital Profiles",
                            color = Color.White,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                        Text(
                            text = if (bn) "প্রতিটি পশুর জন্য স্থায়ী আইডি, QR কার্ড, টিকা রিমাইন্ডার ও লাভ-ক্ষতির সম্পূর্ণ হিসাব।"
                            else "Permanent IDs, QR tags, vaccine reminders and per-animal P&L in one place.",
                            color = Color.White.copy(alpha = 0.88f),
                            fontSize = 12.sp
                        )
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.padding(top = 4.dp)
                        ) {
                            Button(
                                onClick = { onNavigateSection(NavSection.ANIMALS, false) },
                                shape = RoundedCornerShape(12.dp),
                                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = FarmPalette.GoldCta, contentColor = FarmPalette.GoldInk)
                            ) {
                                Text(if (bn) "পশু ব্যবস্থাপনা" else "Manage Animals", fontWeight = FontWeight.Bold, fontSize = 12.5.sp)
                            }
                            OutlinedButton(
                                onClick = { onNavigateSection(NavSection.ANIMALS, true) },
                                shape = RoundedCornerShape(12.dp),
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.35f)),
                                colors = ButtonDefaults.outlinedButtonColors(containerColor = Color.White.copy(alpha = 0.14f), contentColor = Color.White)
                            ) {
                                Text(if (bn) "+ নতুন পশু যোগ" else "+ Add Animal", fontWeight = FontWeight.SemiBold, fontSize = 12.5.sp)
                            }
                            OutlinedButton(
                                onClick = onOpenScanner,
                                shape = RoundedCornerShape(12.dp),
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.35f)),
                                colors = ButtonDefaults.outlinedButtonColors(containerColor = Color.White.copy(alpha = 0.14f), contentColor = Color.White)
                            ) {
                                Icon(FarmIcons.QrCodeScanner, contentDescription = null, modifier = Modifier.size(15.dp))
                                Spacer(Modifier.width(4.dp))
                                Text(if (bn) "কিউআর" else "QR", fontWeight = FontWeight.SemiBold, fontSize = 12.5.sp)
                            }
                        }
                    }
                }
            }
        }

        // 7. Quick Actions & Date Range Strip
        item {
            FarmCard(modifier = Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = if (bn) "দ্রুত কার্যক্রম ও সময়সীমা · ${fmtTextNum(SmartReminderEngine.formatDisplayDate(today))}"
                        else "Quick Actions & Period · ${SmartReminderEngine.formatDisplayDate(today)}",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold
                    )
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = onQuickAdd,
                            shape = RoundedCornerShape(12.dp),
                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = FarmPalette.Primary, contentColor = Color.White)
                        ) {
                            Text(if (bn) "+ দ্রুত যোগ (১৭)" else "+ Quick Add (17)", fontWeight = FontWeight.Bold, fontSize = 12.5.sp)
                        }
                        OutlinedButton(
                            onClick = onOpenConverter,
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp)
                        ) {
                            Text(if (bn) "জমি ও ওজন কনভার্টার" else "Land & Weight Converter", fontWeight = FontWeight.SemiBold, fontSize = 12.5.sp)
                        }
                    }
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    val rangeLabels = if (bn) listOf("আজ", "৭ দিন", "এই মাস", "এই বছর", "সর্বমোট")
                    else listOf("Today", "7 Days", "This Month", "This Year", "All Time")
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        itemsIndexed(rangeLabels) { idx, lbl ->
                            FilterChip(
                                selected = dateRangeIdx == idx,
                                onClick = { dateRangeIdx = idx },
                                label = { Text(lbl, fontSize = 12.sp, maxLines = 1) }
                            )
                        }
                    }
                    val netRange = rangeIncome - rangeExpense
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text("+${FarmCalculators.formatBDTLocalized(rangeIncome, bn)}", color = greenTint, fontWeight = FontWeight.Bold, fontSize = 12.5.sp)
                        Text("-${FarmCalculators.formatBDTLocalized(rangeExpense, bn)}", color = redTint, fontWeight = FontWeight.Bold, fontSize = 12.5.sp)
                        Text(
                            text = "${if (bn) "নিট:" else "Net:"} ${FarmCalculators.formatBDTLocalized(netRange, bn)}",
                            color = if (netRange >= 0) primaryTint else redTint,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 12.5.sp
                        )
                    }
                }
            }
        }

        // Executive Farm Microclimate & Livestock Weather Card
        item {
            val w = state.weather
            val isRainy = (w?.rainProbPct ?: 0) >= 45
            val isHot = (w?.tempC ?: 0.0) >= 32.0
            val isCool = w != null && w.tempC <= 18.0
            val heroBg = when {
                isRainy -> Color(0xFF1E3A5F)
                isHot -> Color(0xFF7C2D12)
                else -> Color(0xFF0F4C5C)
            }
            val conditionLabel = when {
                w == null -> if (bn) "অফলাইন মোড" else "Offline Cache"
                isRainy -> if (bn) "বৃষ্টির সম্ভাবনা" else "Rain Expected"
                isHot -> if (bn) "উচ্চ তাপমাত্রা" else "High Heat"
                isCool -> if (bn) "শীতল আবহাওয়া" else "Cool Breeze"
                else -> if (bn) "স্বস্তিদায়ক আবহাওয়া" else "Comfortable Weather"
            }
            val livestockAdvice = when {
                w == null -> if (bn) "অনলাইন হলে লাইভ আবহাওয়া ও খামারের তাপমাত্রা সতর্কতা দেখা যাবে।" else "Connect to fetch Open-Meteo farm microclimate forecast."
                isHot -> if (bn) "শেডে ফ্যান ও পর্যাপ্ত বিশুদ্ধ ঠান্ডা পানি রাখুন; দুপুরের কড়া রোদে চারণ এড়িয়ে চলুন।" else "Ensure shed ventilation and cool drinking water; avoid midday grazing."
                isRainy -> if (bn) "শেডের ছাউনি ও ড্রেনেজ পরীক্ষা করুন; ভেজা বিছানা বদলে শুকনো খড় দিন।" else "Keep sheds dry and inspect roof/drainage before rain."
                isCool -> if (bn) "নবজাতক বাছুর ও হাঁস-মুরগির ব্রুডারে রাতের ঠান্ডা বাতাস থেকে সুরক্ষা দিন।" else "Protect newborn kids/chicks from cool night drafts."
                else -> if (bn) "চারণ ও স্বাভাবিক টিকা কার্যক্রমের জন্য অনুকূল আবহাওয়া।" else "Ideal conditions for grazing and routine vaccination schedules."
            }

            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(22.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Column(modifier = Modifier.fillMaxWidth()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(heroBg)
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                modifier = Modifier.weight(1f).padding(end = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(42.dp)
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(Color.White.copy(alpha = 0.16f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = if (isRainy) FarmIcons.Cloud else FarmIcons.Sun,
                                        contentDescription = null,
                                        tint = if (isRainy) Color(0xFFBAE6FD) else Color(0xFFFDE047),
                                        modifier = Modifier.size(24.dp)
                                    )
                                }
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = if (bn) "খামারের আবহাওয়া" else "Farm Microclimate",
                                        color = Color.White,
                                        fontWeight = FontWeight.Bold,
                                        style = MaterialTheme.typography.titleMedium,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "${w?.locationName ?: (activeFarm?.address ?: "Dhaka, Bangladesh")} · Open-Meteo",
                                        color = Color(0xFFCCFBF1),
                                        style = MaterialTheme.typography.labelSmall,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                            Box(
                                modifier = Modifier
                                    .wrapContentWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Color.White.copy(alpha = 0.18f))
                                    .clickable(enabled = !state.weatherLoading) { onRefreshWeather() }
                                    .padding(horizontal = 12.dp, vertical = 7.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    if (state.weatherLoading) {
                                        CircularProgressIndicator(
                                            modifier = Modifier.size(14.dp),
                                            color = Color.White,
                                            strokeWidth = 2.dp
                                        )
                                    } else {
                                        Icon(FarmIcons.Refresh, contentDescription = null, tint = Color.White, modifier = Modifier.size(15.dp))
                                    }
                                    Text(
                                        text = if (state.weatherLoading) (if (bn) "লোড হচ্ছে..." else "Syncing...") else (if (bn) "আপডেট" else "Refresh"),
                                        color = Color.White,
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                        softWrap = false
                                    )
                                }
                            }
                        }

                        if (w != null) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.Bottom
                            ) {
                                Column {
                                    Text(
                                        text = "${fmtTextNum(String.format("%.1f", w.tempC))}°C",
                                        color = Color.White,
                                        style = MaterialTheme.typography.displaySmall,
                                        fontWeight = FontWeight.ExtraBold
                                    )
                                    Text(
                                        text = conditionLabel,
                                        color = Color(0xFF99F6E4),
                                        style = MaterialTheme.typography.bodyMedium,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    WeatherMiniStatChip(
                                        icon = FarmIcons.Droplet,
                                        value = "${fmtCount(w.humidityPct)}%",
                                        label = if (bn) "আর্দ্রতা" else "Humidity"
                                    )
                                    WeatherMiniStatChip(
                                        icon = FarmIcons.Cloud,
                                        value = "${fmtCount(w.rainProbPct)}%",
                                        label = if (bn) "বৃষ্টি" else "Rain"
                                    )
                                    WeatherMiniStatChip(
                                        icon = FarmIcons.Wind,
                                        value = "${fmtTextNum(String.format("%.0f", w.windKmh))}",
                                        label = if (bn) "কি.মি/ঘ" else "km/h"
                                    )
                                }
                            }
                        } else {
                            Text(
                                text = if (bn) "অফলাইনে আবহাওয়া ডেটা নেই — অনলাইন হলে আপডেট দিন" else "No cached weather data yet",
                                color = Color(0xFFE2E8F0),
                                style = MaterialTheme.typography.bodyMedium
                            )
                        }
                    }

                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (w != null && w.daily.isNotEmpty()) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                w.daily.take(3).forEachIndexed { idx, d ->
                                    val dayLabel = when (idx) {
                                        0 -> if (bn) "আজ" else "Today"
                                        1 -> if (bn) "আগামীকাল" else "Tomorrow"
                                        else -> fmtTextNum(SmartReminderEngine.formatDisplayDate(d.date).take(5))
                                    }
                                    Column(
                                        modifier = Modifier
                                            .weight(1f)
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f))
                                            .padding(vertical = 8.dp, horizontal = 6.dp),
                                        horizontalAlignment = Alignment.CenterHorizontally
                                    ) {
                                        Text(dayLabel, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, maxLines = 1)
                                        Text(
                                            text = "${fmtTextNum(String.format("%.0f", d.minC))}°–${fmtTextNum(String.format("%.0f", d.maxC))}°",
                                            style = MaterialTheme.typography.bodySmall,
                                            fontWeight = FontWeight.SemiBold,
                                            maxLines = 1
                                        )
                                        Text(
                                            text = if (bn) "বৃষ্টি ${fmtCount(d.rainProbPct)}%" else "Rain ${d.rainProbPct}%",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.primary,
                                            maxLines = 1
                                        )
                                    }
                                }
                            }
                        }

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.42f))
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(FarmIcons.Info, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(16.dp))
                            Text(
                                text = livestockAdvice,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                        }
                    }
                }
            }
        }

        // 9. Native Canvas Charts
        item { FarmDualBarChart(bn = bn, points = monthlySeries) }
        item { FarmExpenseDonutChart(bn = bn, slices = expenseSlices) }

        // 10. 2-Column Species Breakdown Grid
        item {
            Text(
                text = if (bn) "প্রজাতিভিত্তিক খামারের সংখ্যা" else "Species Livestock Breakdown",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold
            )
        }
        items(speciesRows, key = { pair -> pair.first().id }) { pair ->
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                pair.forEach { sp ->
                    val stats = speciesStatsMap[sp.id]
                    val count = stats?.get(0) ?: 0
                    val sick = stats?.get(1) ?: 0
                    val male = stats?.get(2) ?: 0
                    val female = stats?.get(3) ?: 0
                    val subLabel = if (sick > 0) {
                        if (bn) "${fmtCount(sick)} অসুস্থ · ${fmtCount(male)}M/${fmtCount(female)}F"
                        else "$sick sick · ${male}M/${female}F"
                    } else {
                        if (bn) "সব সুস্থ · ${fmtCount(male)}M/${fmtCount(female)}F"
                        else "All healthy · ${male}M/${female}F"
                    }
                    FarmCard(
                        modifier = Modifier.weight(1f).clickable { onOpenSpecies(sp.id, sp.category) },
                        radius = 16.dp,
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 11.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f).padding(end = 6.dp)) {
                                Text(
                                    text = if (bn) sp.nameBn else sp.nameEn,
                                    fontWeight = FontWeight.SemiBold,
                                    style = MaterialTheme.typography.bodyMedium,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = subLabel,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = if (sick > 0) redTint else MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            Text(
                                text = fmtCount(count),
                                fontWeight = FontWeight.ExtraBold,
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.primary,
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }
                }
                if (pair.size == 1) Spacer(Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun SmartAnimalLookupCard(
    bn: Boolean,
    nextIdPreview: String,
    activeAnimals: List<AnimalRecord>,
    onNavigateAnimals: () -> Unit,
    onOpenAnimalProfile: (String) -> Unit,
    onOpenScanner: () -> Unit
) {
    var idLookup by remember { mutableStateOf("") }
    val matchingAnimals = remember(idLookup, activeAnimals) {
        val q = idLookup.trim().lowercase()
        if (q.isEmpty()) emptyList()
        else activeAnimals.filter {
            it.id.lowercase().contains(q) || it.name.lowercase().contains(q) || it.breed.lowercase().contains(q)
        }.take(5)
    }

    FarmCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = if (bn) "পশু ID স্মার্ট অনুসন্ধান" else "Smart Animal ID Lookup",
                    fontWeight = FontWeight.Bold,
                    style = MaterialTheme.typography.titleMedium,
                    modifier = Modifier.weight(1f).padding(end = 8.dp),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                TextButton(onClick = onNavigateAnimals, contentPadding = PaddingValues(horizontal = 6.dp, vertical = 2.dp)) {
                    Text(if (bn) "ফিল্টার ও সব পশু" else "Filter & All", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.SemiBold, maxLines = 1, softWrap = false)
                }
            }
            OutlinedTextField(
                value = idLookup,
                onValueChange = { idLookup = it },
                placeholder = { Text(if (bn) "$nextIdPreview বা নাম লিখে খুঁজুন" else "Search $nextIdPreview or name", maxLines = 1, overflow = TextOverflow.Ellipsis) },
                leadingIcon = { Icon(FarmIcons.Search, contentDescription = null, modifier = Modifier.size(19.dp)) },
                trailingIcon = {
                    IconButton(onClick = onOpenScanner) {
                        Icon(FarmIcons.QrCodeScanner, contentDescription = "Scan QR", tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp))
                    }
                },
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
            if (matchingAnimals.isNotEmpty()) {
                matchingAnimals.forEach { m ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(MaterialTheme.colorScheme.background)
                            .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(10.dp))
                            .clickable { onOpenAnimalProfile(m.id) }
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("${m.name} (${m.id})", fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f).padding(end = 8.dp), maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(m.breed, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, softWrap = false)
                    }
                }
            }
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = {
                        val target = matchingAnimals.firstOrNull()
                        if (target != null) onOpenAnimalProfile(target.id) else onNavigateAnimals()
                    },
                    modifier = Modifier.weight(1f).height(46.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = FarmPalette.Primary, contentColor = Color.White)
                ) {
                    Icon(FarmIcons.Search, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(if (bn) "প্রোফাইল খুঁজুন" else "Find Profile", fontWeight = FontWeight.Bold, maxLines = 1, softWrap = false)
                }
                OutlinedButton(
                    onClick = onOpenScanner,
                    modifier = Modifier.height(46.dp),
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    contentPadding = PaddingValues(horizontal = 14.dp)
                ) {
                    Icon(FarmIcons.QrCodeScanner, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(5.dp))
                    Text("QR", fontWeight = FontWeight.Bold, maxLines = 1, softWrap = false)
                }
            }
        }
    }
}

@Composable
private fun WeatherMiniStatChip(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    value: String,
    label: String
) {
    Column(
        modifier = Modifier
            .clip(RoundedCornerShape(12.dp))
            .background(Color.White.copy(alpha = 0.14f))
            .padding(horizontal = 10.dp, vertical = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Icon(icon, contentDescription = null, tint = Color(0xFFCCFBF1), modifier = Modifier.size(14.dp))
        Text(value, color = Color.White, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold, maxLines = 1)
        Text(label, color = Color(0xFFA7F3D0), style = MaterialTheme.typography.labelSmall, maxLines = 1)
    }
}

@Composable
private fun DashboardKpiTile(
    modifier: Modifier = Modifier,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    iconTint: Color,
    value: String,
    valueColor: Color,
    label: String
) {
    Card(
        modifier = modifier,
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(
            modifier = Modifier.padding(16.dp).heightIn(min = 78.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Icon(icon, contentDescription = null, tint = iconTint, modifier = Modifier.size(20.dp))
            Spacer(Modifier.height(6.dp))
            Text(value, color = valueColor, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodySmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
fun AnimalsScreen(
    state: AndroidFarmUiState,
    viewModel: FarmViewModel,
    initialCategory: SpeciesCategory? = null,
    initialSpeciesId: String? = null,
    filterPulse: Int = 0,
    openAddPulse: Int = 0,
    onOpenScanner: () -> Unit = {}
) {
    val selectedAnimal = state.animals.firstOrNull { it.id == state.selectedProfileAnimalId }
    if (selectedAnimal != null) {
        AnimalProfileScreen(animal = selectedAnimal, state = state, viewModel = viewModel)
        return
    }

    val bn = state.language == AppLanguage.BN
    var showAddForm by remember { mutableStateOf(false) }
    var editingAnimal by remember { mutableStateOf<AnimalRecord?>(null) }
    var searchQuery by remember { mutableStateOf("") }
    var selectedCategory by remember(filterPulse) { mutableStateOf(initialCategory) }
    var selectedSpecies by remember(filterPulse) { mutableStateOf(initialSpeciesId ?: "all") }
    LaunchedEffect(openAddPulse) {
        if (openAddPulse > 0) showAddForm = true
    }

    val speciesCategoryMap = remember(state.speciesCatalog) { state.speciesCatalog.associate { it.id to it.category } }
    val farmAnimals = remember(state.animals, state.activeFarmId) {
        state.animals.filter { it.farmId == state.activeFarmId && !it.archived }
    }
    val filteredAnimals = remember(farmAnimals, searchQuery, selectedSpecies, selectedCategory, speciesCategoryMap) {
        val q = searchQuery.trim().lowercase()
        farmAnimals.filter { a ->
            val catOk = selectedCategory == null || speciesCategoryMap[a.speciesId] == selectedCategory
            val spOk = selectedSpecies == "all" || a.speciesId == selectedSpecies
            val qOk = q.isEmpty() ||
                a.id.lowercase().contains(q) ||
                a.name.lowercase().contains(q) ||
                a.breed.lowercase().contains(q) ||
                a.location.lowercase().contains(q)
            catOk && spOk && qOk
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize().imePadding(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        // TOP (+) Add New Animal + QR Scan Buttons
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                    Text(if (bn) "পশু ব্যবস্থাপনা (${filteredAnimals.size})" else "Animal Management (${filteredAnimals.size})", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                    Text(if (bn) "যেকোনো পশুর প্রোফাইলে ট্যাপ করুন" else "Tap any animal for its 16-tab digital profile", style = MaterialTheme.typography.bodySmall)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = onOpenScanner) {
                        Icon(FarmIcons.QrCodeScanner, contentDescription = "Scan QR", tint = MaterialTheme.colorScheme.primary)
                    }
                    Button(
                        onClick = { showAddForm = true },
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp)
                    ) {
                        Icon(FarmIcons.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(4.dp))
                        Text(if (bn) "নতুন পশু" else "Add Animal", maxLines = 1, softWrap = false)
                    }
                }
            }
        }

        // Search + Species Filter Chips
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    label = { Text(if (bn) "ID, নাম, জাত বা শেড খুঁজুন" else "Search ID, name, breed or shed") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    item {
                        FilterChip(
                            selected = selectedSpecies == "all" && selectedCategory == null,
                            onClick = { selectedSpecies = "all"; selectedCategory = null },
                            label = { Text(if (bn) "সব (${farmAnimals.size})" else "All (${farmAnimals.size})") }
                        )
                    }
                    items(state.speciesCatalog, key = { it.id }) { sp ->
                        FilterChip(
                            selected = selectedSpecies == sp.id,
                            onClick = { selectedSpecies = sp.id; selectedCategory = null },
                            label = { Text(if (bn) sp.nameBn else sp.nameEn) }
                        )
                    }
                }
            }
        }

        items(filteredAnimals, key = { it.id }) { a ->
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { viewModel.openAnimalProfile(a.id) },
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                        Text(a.name, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                        Text("${a.id} · ${a.breed}", style = MaterialTheme.typography.bodySmall)
                        Text(
                            "${a.currentWeightKg} kg · ${FarmCalculators.formatBDT(a.estimatedMarketValue)} · ${a.status}",
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                    Row {
                        IconButton(onClick = { editingAnimal = a }) {
                            Icon(FarmIcons.Edit, contentDescription = "Edit")
                        }
                        IconButton(onClick = { viewModel.requestDeleteAnimal(a.id) }) {
                            Icon(FarmIcons.Delete, contentDescription = "Delete", tint = MaterialTheme.colorScheme.error)
                        }
                    }
                }
            }
        }

        // BOTTOM (+) Add New Animal Button
        item {
            OutlinedButton(
                onClick = { showAddForm = true },
                modifier = Modifier.fillMaxWidth().padding(top = 6.dp)
            ) {
                Icon(FarmIcons.Add, contentDescription = null)
                Spacer(Modifier.width(6.dp))
                Text(if (bn) "(+) নতুন পশুর প্রোফাইল তৈরি করুন" else "(+) Add New Animal Profile")
            }
        }
    }

    if (showAddForm) {
        AddAnimalFormDialog(
            bn = bn,
            state = state,
            peekNextId = viewModel::peekNextAnimalId,
            onDismiss = { showAddForm = false },
            onSave = { name, spId, breed, gender, dob, weight, price, loc, notes, acqSource, purDate, motherId, fatherId, prevVac, startQuar ->
                viewModel.addAnimal(
                    name = name,
                    speciesId = spId,
                    breed = breed,
                    gender = gender,
                    dob = dob,
                    weightKg = weight,
                    price = price,
                    estimatedValue = price,
                    location = loc,
                    notes = notes,
                    openProfileAfterSave = true,
                    acquisitionSource = acqSource,
                    purchaseDate = purDate,
                    motherId = motherId,
                    fatherId = fatherId,
                    previousVaccinationSummary = prevVac,
                    startQuarantine = startQuar
                )
                showAddForm = false
            }
        )
    }

    editingAnimal?.let { target ->
        EditAnimalPinDialog(
            bn = bn,
            animal = target,
            onDismiss = { editingAnimal = null },
            onSave = { newName, newWeight, newStatus, newEst, newLoc, newNotes ->
                editingAnimal = null
                viewModel.requestEditAnimal(target.id, newName, newWeight, newStatus, newEst, newLoc, newNotes)
            }
        )
    }
}

@Composable
private fun AddAnimalFormDialog(
    bn: Boolean,
    state: AndroidFarmUiState,
    peekNextId: (String) -> String,
    onDismiss: () -> Unit,
    onSave: (
        name: String,
        speciesId: String,
        breed: String,
        gender: String,
        dob: String,
        weightKg: Double,
        price: Double,
        location: String,
        notes: String,
        acquisitionSource: String,
        purchaseDate: String,
        motherId: String,
        fatherId: String,
        previousVacSummary: String,
        startQuarantine: Boolean
    ) -> Unit
) {
    val todayIso = remember(state.reminderSettings.timezoneId) { SmartReminderEngine.todayIso(state.reminderSettings.timezoneId) }
    var speciesId by remember { mutableStateOf("goat") }
    var name by remember { mutableStateOf("") }
    var breed by remember { mutableStateOf("ব্ল্যাক বেঙ্গল") }
    var gender by remember { mutableStateOf("female") }
    var acquisitionSource by remember { mutableStateOf("birth") }
    var dob by remember { mutableStateOf(todayIso) }
    var dobTouched by remember { mutableStateOf(false) }
    var ageInput by remember { mutableStateOf("") }
    var ageUnit by remember { mutableStateOf("MONTHS") }
    var purchaseDate by remember { mutableStateOf(todayIso) }
    var motherId by remember { mutableStateOf("") }
    var fatherId by remember { mutableStateOf("") }
    var previousVacSummary by remember { mutableStateOf("") }
    var startQuarantine by remember { mutableStateOf(false) }
    var weight by remember { mutableStateOf("18") }
    var price by remember { mutableStateOf("0") }
    var location by remember { mutableStateOf("Shed A") }
    var notes by remember { mutableStateOf("") }
    val previewId = peekNextId(speciesId)

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (bn) "+ নতুন পশুর প্রোফাইল" else "+ Add New Animal") },
        text = {
            LazyColumn(
                modifier = Modifier.heightIn(max = 410.dp).imePadding(),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                item {
                    OutlinedTextField(
                        value = previewId,
                        onValueChange = {},
                        readOnly = true,
                        label = { Text(if (bn) "স্থায়ী Unique Animal ID (স্বয়ংক্রিয়)" else "Permanent Animal ID (Auto)") },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
                item {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(state.speciesCatalog, key = { it.id }) { sp ->
                            FilterChip(
                                selected = speciesId == sp.id,
                                onClick = {
                                    speciesId = sp.id
                                    breed = sp.breeds.firstOrNull() ?: ""
                                },
                                label = { Text(if (bn) sp.nameBn else sp.nameEn) }
                            )
                        }
                    }
                }
                item {
                    OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text(if (bn) "পশুর নাম" else "Name") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = breed, onValueChange = { breed = it }, label = { Text(if (bn) "জাত" else "Breed") }, modifier = Modifier.fillMaxWidth())
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(selected = gender == "female", onClick = { gender = "female" }, label = { Text(if (bn) "স্ত্রী" else "Female") })
                        FilterChip(selected = gender == "male", onClick = { gender = "male" }, label = { Text(if (bn) "পুরুষ" else "Male") })
                    }
                    Text(if (bn) "উৎস (Acquisition)" else "Acquisition Source", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        item {
                            FilterChip(
                                selected = acquisitionSource == "birth",
                                onClick = {
                                    acquisitionSource = "birth"
                                    startQuarantine = false
                                    if (!dobTouched && dob.isBlank()) dob = todayIso
                                },
                                label = { Text(if (bn) "খামারে জন্ম / বাচ্চা" else "Farm Birth") }
                            )
                        }
                        item {
                            FilterChip(
                                selected = acquisitionSource == "purchase",
                                onClick = {
                                    acquisitionSource = "purchase"
                                    startQuarantine = true
                                    if (!dobTouched && ageInput.isBlank() && dob == todayIso) dob = ""
                                },
                                label = { Text(if (bn) "কেনা পশু (ক্রয়)" else "Purchased") }
                            )
                        }
                        item {
                            FilterChip(
                                selected = acquisitionSource == "transfer",
                                onClick = { acquisitionSource = "transfer" },
                                label = { Text(if (bn) "স্থানান্তর" else "Transfer") }
                            )
                        }
                    }
                    OutlinedTextField(
                        value = ageInput,
                        onValueChange = { raw ->
                            val digits = raw.filter { it.isDigit() }.take(3)
                            ageInput = digits
                            val amt = digits.toIntOrNull()
                            if (amt != null) {
                                dob = SmartReminderEngine.computeDobFromAge(todayIso, amt, ageUnit)
                                dobTouched = true
                            }
                        },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        label = { Text(if (bn) "বয়স (লিখলে জন্ম তারিখ স্বয়ংক্রিয় হবে)" else "Age (auto-fills DOB)") },
                        modifier = Modifier.fillMaxWidth()
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        val units = listOf("DAYS" to (if (bn) "দিন" else "Days"), "MONTHS" to (if (bn) "মাস" else "Months"), "YEARS" to (if (bn) "বছর" else "Years"))
                        items(units) { (uKey, uLbl) ->
                            FilterChip(
                                selected = ageUnit == uKey,
                                onClick = {
                                    ageUnit = uKey
                                    val amt = ageInput.toIntOrNull()
                                    if (amt != null) {
                                        dob = SmartReminderEngine.computeDobFromAge(todayIso, amt, uKey)
                                        dobTouched = true
                                    }
                                },
                                label = { Text(uLbl) }
                            )
                        }
                    }
                    OutlinedTextField(
                        value = dob,
                        onValueChange = {
                            dob = it
                            dobTouched = true
                            ageInput = ""
                        },
                        singleLine = true,
                        label = { Text(if (bn) "জন্ম তারিখ (YYYY-MM-DD)" else "DOB (YYYY-MM-DD)") },
                        supportingText = if (dob.isNotBlank()) {
                            { Text(if (bn) "হিসাবকৃত বয়স: ${SmartReminderEngine.formatAgeSummary(dob, todayIso, true)}" else "Age: ${SmartReminderEngine.formatAgeSummary(dob, todayIso, false)}") }
                        } else {
                            { Text(if (bn) "বয়স বা জন্ম তারিখ না জানলে ফাঁকা রাখুন; কেনা পশুর সম্ভাব্য টিকা শিডিউল তৈরি হবে।" else "Leave blank if unknown; advisory schedule will still be generated.") }
                        },
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (acquisitionSource == "purchase") {
                        OutlinedTextField(value = purchaseDate, onValueChange = { purchaseDate = it }, label = { Text(if (bn) "ক্রয়ের তারিখ (YYYY-MM-DD)" else "Purchase Date (YYYY-MM-DD)") }, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = previousVacSummary, onValueChange = { previousVacSummary = it }, label = { Text(if (bn) "পূর্বের টিকার তথ্য (জানা থাকলে)" else "Previous Vaccination Summary") }, modifier = Modifier.fillMaxWidth())
                    } else {
                        OutlinedTextField(value = motherId, onValueChange = { motherId = it }, label = { Text(if (bn) "মায়ের ID (টিকা ইতিহাসের জন্য, ঐচ্ছিক)" else "Mother ID (Optional)") }, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(value = fatherId, onValueChange = { fatherId = it }, label = { Text(if (bn) "বাবার ID (ঐচ্ছিক)" else "Father ID (Optional)") }, modifier = Modifier.fillMaxWidth())
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = startQuarantine, onCheckedChange = { startQuarantine = it })
                        Text(if (bn) "৩০ দিনের কোয়ারেন্টাইন ও ভেট ক্লিয়ারেন্স চালু করুন" else "Start 30-Day Quarantine Tracking", style = MaterialTheme.typography.bodySmall)
                    }
                    OutlinedTextField(value = weight, onValueChange = { weight = it }, label = { Text(if (bn) "ওজন (কেজি)" else "Weight (kg)") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = price, onValueChange = { price = it }, label = { Text(if (bn) "ক্রয়/আনুমানিক মূল্য (৳)" else "Price / Value (৳)") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = location, onValueChange = { location = it }, label = { Text(if (bn) "ঘরের নম্বর" else "Shed / Location") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = notes, onValueChange = { notes = it }, label = { Text(if (bn) "নোট" else "Notes") }, modifier = Modifier.fillMaxWidth())
                }
            }
        },
        confirmButton = {
            Button(onClick = {
                onSave(
                    name.trim(),
                    speciesId,
                    breed.trim(),
                    gender,
                    dob.trim(),
                    weight.toDoubleOrNull() ?: 0.0,
                    price.toDoubleOrNull() ?: 0.0,
                    location.trim(),
                    notes.trim(),
                    acquisitionSource,
                    purchaseDate.trim(),
                    motherId.trim(),
                    fatherId.trim(),
                    previousVacSummary.trim(),
                    startQuarantine
                )
            }) { Text(if (bn) "সংরক্ষণ ও প্রোফাইল খুলুন" else "Save & Open Profile") }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text(if (bn) "বাতিল" else "Cancel") }
        }
    )
}

@Composable
private fun EditAnimalPinDialog(
    bn: Boolean,
    animal: AnimalRecord,
    onDismiss: () -> Unit,
    onSave: (String, Double, String, Double, String, String) -> Unit
) {
    var name by remember { mutableStateOf(animal.name) }
    var weight by remember { mutableStateOf(animal.currentWeightKg.toString()) }
    var status by remember { mutableStateOf(animal.status) }
    var estVal by remember { mutableStateOf(animal.estimatedMarketValue.toString()) }
    var loc by remember { mutableStateOf(animal.location) }
    var notes by remember { mutableStateOf(animal.notes) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (bn) "পশুর তথ্য সম্পাদনা (PIN সুরক্ষিত)" else "Edit Animal (PIN Protected)") },
        text = {
            LazyColumn(
                modifier = Modifier.heightIn(max = 380.dp).imePadding(),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                item {
                    OutlinedTextField(value = animal.id, onValueChange = {}, readOnly = true, label = { Text("Permanent ID (Locked)") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text(if (bn) "নাম" else "Name") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = weight, onValueChange = { weight = it }, label = { Text(if (bn) "ওজন (কেজি)" else "Weight (kg)") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = estVal, onValueChange = { estVal = it }, label = { Text(if (bn) "বর্তমান মূল্য (৳)" else "Est. Value (৳)") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = status, onValueChange = { status = it }, label = { Text("Status (active/sick/pregnant/sold)") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = loc, onValueChange = { loc = it }, label = { Text(if (bn) "অবস্থান" else "Location") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = notes, onValueChange = { notes = it }, label = { Text(if (bn) "নোট" else "Notes") }, modifier = Modifier.fillMaxWidth())
                }
            }
        },
        confirmButton = {
            Button(onClick = {
                onSave(
                    name.trim(),
                    weight.toDoubleOrNull() ?: animal.currentWeightKg,
                    status.trim(),
                    estVal.toDoubleOrNull() ?: animal.estimatedMarketValue,
                    loc.trim(),
                    notes.trim()
                )
            }) { Text(if (bn) "আপডেট (PIN যাচাই)" else "Update (Verify PIN)") }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text(if (bn) "বাতিল" else "Cancel") }
        }
    )
}

@Composable
fun AnimalProfileScreen(
    animal: AnimalRecord,
    state: AndroidFarmUiState,
    viewModel: FarmViewModel
) {
    val bn = state.language == AppLanguage.BN
    val tabsBn = listOf("সংক্ষিপ্ত", "স্বাস্থ্য", "আয়", "ব্যয়", "লাভ-লোকসান", "খাদ্য", "ওজন", "প্রজনন", "বংশলতিকা", "উৎপাদন", "টিকা", "ওষুধ", "ছবি-ভিডিও", "ডকুমেন্ট", "রিমাইন্ডার", "ইতিহাস")
    val tabsEn = listOf("Overview", "Health", "Income", "Expenses", "Profit & Loss", "Feed", "Weight", "Breeding", "Family Tree", "Production", "Vaccination", "Medicine", "Media", "Documents", "Reminders", "History")
    val tabs = if (bn) tabsBn else tabsEn

    var activeTab by remember(animal.id) { mutableIntStateOf(0) }
    var showEditModal by remember { mutableStateOf(false) }
    var showProfileMoreMenu by remember { mutableStateOf(false) }
    var showFullQrDialog by remember { mutableStateOf(false) }
    val ctx = LocalContext.current

    val pnl = FarmCalculators.calcAnimalFinancialBreakdown(animal, state.finance, state.health, state.vaccinations, state.feedLogs)
    val aHealth = state.health.filter { it.animalId == animal.id }
    val aFinance = state.finance.filter { it.animalId == animal.id || it.refId == animal.id || it.description.contains(animal.id) }
    val aWeights = state.weights.filter { it.animalId == animal.id }
    val aFeeds = state.feedLogs.filter { it.animalId == animal.id }
    val aVacc = state.vaccinations.filter { it.animalId == animal.id }
    val aBreed = state.breeding.filter { it.damId == animal.id || it.sireId == animal.id }
    val aDocs = state.documents.filter { it.animalId == animal.id }
    val aRem = state.reminders.filter { it.animalId == animal.id }
    val aAudit = state.auditLogs.filter { it.animalId == animal.id || it.targetId == animal.id }

    Column(modifier = Modifier.fillMaxSize()) {
        // Top Header Bar with Working 3-Dot Menu
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.weight(1f).padding(end = 6.dp)
            ) {
                IconButton(onClick = { viewModel.openAnimalProfile(null) }) {
                    Icon(FarmIcons.ArrowBack, contentDescription = "Back")
                }
                Text("Animal Profile", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                Icon(FarmIcons.Lock, contentDescription = null, tint = Color(0xFF16A34A), modifier = Modifier.size(16.dp))
                Text(if (state.pinConfigured) "PIN" else "Setup PIN", style = MaterialTheme.typography.labelMedium, color = Color(0xFF16A34A), maxLines = 1, softWrap = false)
                IconButton(onClick = { showEditModal = true }) { Icon(FarmIcons.Edit, contentDescription = "Edit") }
                Box {
                    IconButton(onClick = { showProfileMoreMenu = true }) {
                        Icon(FarmIcons.MoreVert, contentDescription = "Profile Options")
                    }
                    DropdownMenu(
                        expanded = showProfileMoreMenu,
                        onDismissRequest = { showProfileMoreMenu = false }
                    ) {
                        DropdownMenuItem(
                            text = { Text(if (bn) "স্থায়ী QR কোড দেখুন" else "View Permanent QR Code") },
                            leadingIcon = { Icon(FarmIcons.QrCodeScanner, contentDescription = null) },
                            onClick = { showProfileMoreMenu = false; showFullQrDialog = true }
                        )
                        DropdownMenuItem(
                            text = { Text(if (bn) "প্রোফাইল সম্পাদনা (PIN)" else "Edit Profile (PIN)") },
                            leadingIcon = { Icon(FarmIcons.Edit, contentDescription = null) },
                            onClick = { showProfileMoreMenu = false; showEditModal = true }
                        )
                        DropdownMenuItem(
                            text = { Text(if (bn) "পশু ID কপি করুন" else "Copy Animal ID") },
                            leadingIcon = { Icon(FarmIcons.Info, contentDescription = null) },
                            onClick = {
                                showProfileMoreMenu = false
                                val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                                cm?.setPrimaryClip(ClipData.newPlainText("AnimalID", animal.id))
                                viewModel.showToast(if (bn) "আইডি কপি হয়েছে: ${animal.id}" else "Copied ${animal.id}")
                            }
                        )
                        DropdownMenuItem(
                            text = { Text(if (bn) "পশু মুছুন (PIN)" else "Delete Animal (PIN)", color = MaterialTheme.colorScheme.error) },
                            leadingIcon = { Icon(FarmIcons.Delete, contentDescription = null, tint = MaterialTheme.colorScheme.error) },
                            onClick = { showProfileMoreMenu = false; viewModel.requestDeleteAnimal(animal.id) }
                        )
                    }
                }
            }
        }

        // Scrollable 16-Tab Strip
        ScrollableTabRow(selectedTabIndex = activeTab, edgePadding = 8.dp) {
            tabs.forEachIndexed { idx, label ->
                Tab(selected = activeTab == idx, onClick = { activeTab = idx }, text = { Text(label, maxLines = 1) })
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize().imePadding(),
            contentPadding = PaddingValues(14.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // Hero Profile Card + Permanent QR Code (always visible on Overview)
            if (activeTab == 0) {
                item {
                    val activeQuar = state.quarantineRecords.firstOrNull { it.animalId == animal.id && it.status != "CLEARED" }
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(14.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                Box(
                                    modifier = Modifier
                                        .size(72.dp)
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(Color(0xFF0F766E).copy(alpha = 0.14f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(FarmIcons.Pets, contentDescription = null, modifier = Modifier.size(38.dp), tint = Color(0xFF0F5132))
                                }
                                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                    Text(animal.name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                                    Text(animal.id, fontWeight = FontWeight.Medium, color = MaterialTheme.colorScheme.primary)
                                    Text("${if (bn) "বয়স:" else "Age:"} ${FarmCalculators.calcAgeLabel(animal.dob, bn)}", style = MaterialTheme.typography.bodySmall)
                                    Text("${if (bn) "ওজন:" else "Weight:"} ${animal.currentWeightKg} কেজি", style = MaterialTheme.typography.bodySmall)
                                    Text(
                                        text = if (activeQuar != null) (if (bn) "● কোয়ারেন্টাইন (লক্ষ্য: ${activeQuar.targetEndDate})" else "● Quarantine until ${activeQuar.targetEndDate}") else "● ${animal.status}",
                                        color = if (activeQuar != null) Color(0xFFD97706) else Color(0xFF16A34A),
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                }
                            }
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                modifier = Modifier.clickable { showFullQrDialog = true }
                            ) {
                                QrCodeCanvas(content = animal.id, sizeDp = 76)
                                Text("Permanent QR", style = MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                }

                // 2x2 Financial KPI Cards
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            KpiMiniCard(if (bn) "মোট আয়" else "Total Income", FarmCalculators.formatBDT(pnl.totalIncome), Color(0xFF16A34A), Modifier.weight(1f))
                            KpiMiniCard(if (bn) "মোট ব্যয়" else "Total Expense", FarmCalculators.formatBDT(pnl.totalExpense), Color(0xFFDC2626), Modifier.weight(1f))
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            KpiMiniCard(if (bn) "নিট লাভ" else "Net Profit", FarmCalculators.formatBDT(pnl.netProfit), if (pnl.netProfit >= 0) Color(0xFF16A34A) else Color(0xFFDC2626), Modifier.weight(1f))
                            KpiMiniCard(if (bn) "বর্তমান ওজন" else "Current Weight", "${animal.currentWeightKg} ${if (bn) "কেজি" else "kg"}", MaterialTheme.colorScheme.onSurface, Modifier.weight(1f))
                        }
                    }
                }

                // 6 Quick Action Launcher Tiles (Matching Screenshot 1: White bordered card + Icon on top + label below)
                item {
                    val quickActions = listOf(
                        Triple(if (bn) "স্বাস্থ্য" else "Health", FarmIcons.Favorite, 1),
                        Triple(if (bn) "আয়" else "Income", FarmIcons.Star, 2),
                        Triple(if (bn) "ব্যয়" else "Expense", FarmIcons.Wallet, 3),
                        Triple(if (bn) "খাদ্য" else "Feed", FarmIcons.ShoppingCart, 5),
                        Triple(if (bn) "ওজন" else "Weight", FarmIcons.Build, 6),
                        Triple(if (bn) "প্রজনন" else "Breeding", FarmIcons.Pets, 7)
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            quickActions.take(3).forEach { (title, iconVec, idx) ->
                                Card(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clickable { activeTab = idx },
                                    shape = RoundedCornerShape(14.dp),
                                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                                ) {
                                    Column(
                                        modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp, horizontal = 6.dp),
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                        verticalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Icon(iconVec, contentDescription = null, tint = Color(0xFF075E45), modifier = Modifier.size(20.dp))
                                        Text(title, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold, maxLines = 1, softWrap = false, textAlign = TextAlign.Center)
                                    }
                                }
                            }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            quickActions.drop(3).forEach { (title, iconVec, idx) ->
                                Card(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clickable { activeTab = idx },
                                    shape = RoundedCornerShape(14.dp),
                                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                                ) {
                                    Column(
                                        modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp, horizontal = 6.dp),
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                        verticalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Icon(iconVec, contentDescription = null, tint = Color(0xFF075E45), modifier = Modifier.size(20.dp))
                                        Text(title, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold, maxLines = 1, softWrap = false, textAlign = TextAlign.Center)
                                    }
                                }
                            }
                        }
                    }
                }

                // In-Profile AI Health Assessment
                item {
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Text(if (bn) "AI প্রোফাইল বিশ্লেষণ" else "AI Health & Profit Insights", fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f).padding(end = 8.dp))
                                Button(onClick = { viewModel.analyzeAnimalProfile(animal.id) }, enabled = !state.animalAiLoading) {
                                    Text(if (state.animalAiLoading) "..." else (if (bn) "বিশ্লেষণ করুন" else "Analyze"), maxLines = 1, softWrap = false)
                                }
                            }
                            if (state.animalAiAnswer.isNotBlank()) {
                                Text(state.animalAiAnswer, style = MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                }
            }

            // Tab-specific views
            when (activeTab) {
                1, 11 -> { // Health or Medicine
                    item {
                        var title by remember { mutableStateOf("") }
                        var med by remember { mutableStateOf("") }
                        var cost by remember { mutableStateOf("") }
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(if (bn) "+ স্বাস্থ্য/চিকিৎসা যোগ (PIN ছাড়াই)" else "+ Add Health/Medicine (No PIN)", fontWeight = FontWeight.Bold)
                                OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text(if (bn) "রোগ / চেকআপ" else "Condition") }, modifier = Modifier.fillMaxWidth())
                                OutlinedTextField(value = med, onValueChange = { med = it }, label = { Text(if (bn) "ওষুধের নাম" else "Medicine") }, modifier = Modifier.fillMaxWidth())
                                OutlinedTextField(value = cost, onValueChange = { cost = it }, label = { Text(if (bn) "খরচ (৳)" else "Cost (৳)") }, modifier = Modifier.fillMaxWidth())
                                Button(onClick = {
                                    if (title.isNotBlank()) {
                                        viewModel.addAnimalHealth(animal.id, title.trim(), "", med.trim(), "", "", cost.toDoubleOrNull() ?: 0.0, if (activeTab == 11) "medicine" else "treatment")
                                        title = ""; med = ""; cost = ""
                                    }
                                }) { Text(if (bn) "সংরক্ষণ" else "Save") }
                            }
                        }
                    }
                    items(aHealth, key = { it.id }) { h ->
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Row(modifier = Modifier.fillMaxWidth().padding(12.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text("${h.diseaseName} · ${h.medicineName}", fontWeight = FontWeight.Bold)
                                    Text("${h.startDate} · ${FarmCalculators.formatBDT(h.cost)}")
                                }
                                IconButton(onClick = { viewModel.requestDeleteHealthRecord(h.id) }) {
                                    Icon(FarmIcons.Delete, contentDescription = "Delete", tint = MaterialTheme.colorScheme.error)
                                }
                            }
                        }
                    }
                }

                2, 3 -> { // Income or Expenses
                    val targetKind = if (activeTab == 2) "income" else "expense"
                    val filtered = aFinance.filter { it.kind == targetKind }
                    item {
                        var cat by remember { mutableStateOf(if (targetKind == "income") "দুধ/বিক্রি" else "খাদ্য/ওষুধ") }
                        var amt by remember { mutableStateOf("") }
                        var note by remember { mutableStateOf("") }
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(if (bn) "+ পশুর ${if (targetKind == "income") "আয়" else "ব্যয়"} যোগ" else "+ Add $targetKind", fontWeight = FontWeight.Bold)
                                OutlinedTextField(value = cat, onValueChange = { cat = it }, label = { Text(if (bn) "খাত" else "Category") }, modifier = Modifier.fillMaxWidth())
                                OutlinedTextField(value = amt, onValueChange = { amt = it }, label = { Text(if (bn) "টাকা (৳)" else "Amount (৳)") }, modifier = Modifier.fillMaxWidth())
                                OutlinedTextField(value = note, onValueChange = { note = it }, label = { Text(if (bn) "বিবরণ" else "Note") }, modifier = Modifier.fillMaxWidth())
                                Button(onClick = {
                                    val v = amt.toDoubleOrNull() ?: 0.0
                                    if (v > 0) {
                                        viewModel.addFinanceTx(targetKind, cat, v, note, animal.id)
                                        amt = ""; note = ""
                                    }
                                }) { Text(if (bn) "সংরক্ষণ" else "Save") }
                            }
                        }
                    }
                    items(filtered, key = { it.id }) { tx ->
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Row(modifier = Modifier.fillMaxWidth().padding(12.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text("${tx.category} — ${FarmCalculators.formatBDT(tx.amount)}", fontWeight = FontWeight.Bold)
                                    Text("${tx.description} (${tx.date})")
                                }
                                IconButton(onClick = { viewModel.requestDeleteFinanceTx(tx.id) }) {
                                    Icon(FarmIcons.Delete, contentDescription = "Delete", tint = MaterialTheme.colorScheme.error)
                                }
                            }
                        }
                    }
                }

                4 -> { // Profit & Loss
                    item {
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(if (bn) "একক লাভ-লোকসান বিবরণী" else "Per-Animal Profit & Loss", fontWeight = FontWeight.Bold)
                                HorizontalDivider()
                                Text("${if (bn) "ক্রয়মূল্য:" else "Purchase:"} ${FarmCalculators.formatBDT(pnl.purchaseCost)}")
                                Text("${if (bn) "সরাসরি ব্যয়:" else "Direct Expenses:"} ${FarmCalculators.formatBDT(pnl.directExpenses)}")
                                Text("${if (bn) "খাদ্য ব্যয়:" else "Feed Cost:"} ${FarmCalculators.formatBDT(pnl.feedCosts)}")
                                Text("${if (bn) "স্বাস্থ্য/টিকা ব্যয়:" else "Health & Vaccine:"} ${FarmCalculators.formatBDT(pnl.healthCosts)}")
                                Text("${if (bn) "মোট আয়:" else "Total Income:"} ${FarmCalculators.formatBDT(pnl.totalIncome)}", color = Color(0xFF16A34A), fontWeight = FontWeight.Bold)
                                Text("${if (bn) "মোট ব্যয়:" else "Total Expense:"} ${FarmCalculators.formatBDT(pnl.totalExpense)}", color = Color(0xFFDC2626), fontWeight = FontWeight.Bold)
                                Text("${if (bn) "নিট লাভ:" else "Net Profit:"} ${FarmCalculators.formatBDT(pnl.netProfit)}", fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }

                5 -> { // Feed
                    item {
                        var fname by remember { mutableStateOf("দানাদার খাদ্য") }
                        var qty by remember { mutableStateOf("2") }
                        var cost by remember { mutableStateOf("") }
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(if (bn) "+ খাদ্য লগ যোগ" else "+ Add Feed Log", fontWeight = FontWeight.Bold)
                                OutlinedTextField(value = fname, onValueChange = { fname = it }, label = { Text(if (bn) "খাদ্যের নাম" else "Feed Name") }, modifier = Modifier.fillMaxWidth())
                                OutlinedTextField(value = qty, onValueChange = { qty = it }, label = { Text(if (bn) "পরিমাণ (কেজি)" else "Qty (kg)") }, modifier = Modifier.fillMaxWidth())
                                OutlinedTextField(value = cost, onValueChange = { cost = it }, label = { Text(if (bn) "খরচ (৳)" else "Cost (৳)") }, modifier = Modifier.fillMaxWidth())
                                Button(onClick = {
                                    viewModel.addAnimalFeed(animal.id, fname, qty.toDoubleOrNull() ?: 0.0, cost.toDoubleOrNull() ?: 0.0)
                                    cost = ""
                                }) { Text(if (bn) "সংরক্ষণ" else "Save") }
                            }
                        }
                    }
                    items(aFeeds, key = { it.id }) { f ->
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(12.dp)) {
                                Text("${f.feedName} · ${f.quantityKg} kg", fontWeight = FontWeight.Bold)
                                Text("${f.date} · ${FarmCalculators.formatBDT(f.cost)}")
                            }
                        }
                    }
                }

                6 -> { // Weight
                    item {
                        var w by remember { mutableStateOf("") }
                        var note by remember { mutableStateOf("") }
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(if (bn) "+ ওজন রেকর্ড যোগ" else "+ Add Weight Entry", fontWeight = FontWeight.Bold)
                                OutlinedTextField(value = w, onValueChange = { w = it }, label = { Text(if (bn) "নতুন ওজন (কেজি)" else "New Weight (kg)") }, modifier = Modifier.fillMaxWidth())
                                OutlinedTextField(value = note, onValueChange = { note = it }, label = { Text(if (bn) "নোট" else "Note") }, modifier = Modifier.fillMaxWidth())
                                Button(onClick = {
                                    val kg = w.toDoubleOrNull() ?: 0.0
                                    if (kg > 0) {
                                        viewModel.addAnimalWeight(animal.id, kg, note)
                                        w = ""; note = ""
                                    }
                                }) { Text(if (bn) "সংরক্ষণ" else "Save") }
                            }
                        }
                    }
                    items(aWeights, key = { it.id }) { wt ->
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Row(modifier = Modifier.fillMaxWidth().padding(12.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text("${wt.date} ${wt.note}")
                                Text("${wt.weightKg} kg", fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }

                7, 8 -> { // Breeding & Family Tree
                    item {
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(if (bn) "বংশগতি তথ্য" else "Lineage Info", fontWeight = FontWeight.Bold)
                                Text("${if (bn) "মা (Dam):" else "Mother:"} ${animal.motherId.ifBlank { "N/A" }}")
                                Text("${if (bn) "বাবা (Sire):" else "Father:"} ${animal.fatherId.ifBlank { "N/A" }}")
                            }
                        }
                    }
                    if (activeTab == 7) {
                        item {
                            var partnerId by remember { mutableStateOf("") }
                            var bDate by remember { mutableStateOf(FarmCalculators.todayDhaka()) }
                            var pregnant by remember { mutableStateOf(true) }
                            Card(modifier = Modifier.fillMaxWidth()) {
                                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Text(if (bn) "+ প্রজনন রেকর্ড যোগ" else "+ Add Breeding", fontWeight = FontWeight.Bold)
                                    OutlinedTextField(value = partnerId, onValueChange = { partnerId = it }, label = { Text(if (bn) "সঙ্গী পশুর ID" else "Partner Animal ID") }, modifier = Modifier.fillMaxWidth())
                                    OutlinedTextField(value = bDate, onValueChange = { bDate = it }, label = { Text(if (bn) "তারিখ (YYYY-MM-DD)" else "Date") }, modifier = Modifier.fillMaxWidth())
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Checkbox(checked = pregnant, onCheckedChange = { pregnant = it })
                                        Text(if (bn) "গর্ভবতী" else "Pregnant")
                                    }
                                    Button(onClick = { viewModel.addAnimalBreeding(animal.id, partnerId, bDate, pregnant, "") }) {
                                        Text(if (bn) "সংরক্ষণ" else "Save")
                                    }
                                }
                            }
                        }
                        items(aBreed, key = { it.id }) { b ->
                            Card(modifier = Modifier.fillMaxWidth()) {
                                Column(modifier = Modifier.padding(12.dp)) {
                                    Text("Dam ${b.damId} × Sire ${b.sireId.ifBlank { "?" }}", fontWeight = FontWeight.Bold)
                                    Text("Due: ${b.expectedDeliveryDate} · Pregnant: ${b.isPregnant}")
                                }
                            }
                        }
                    }
                }

                10 -> { // Individual Animal Vaccination Profile & Vet-Approved Schedule
                    val normalizedVacRecs = state.vaccinationRecords.filter { it.animalId == animal.id }
                    val approvedSchedules = DefaultVaccinationCatalog.forSpecies(animal.speciesId)
                    val animalVacReminders = state.reminderItems.filter { it.animalId == animal.id && !SmartReminderEngine.isTerminalStatus(it.status) }
                    item {
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                        ) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(if (bn) "স্বতন্ত্র টিকাদান প্রোফাইল" else "Individual Vaccination Profile", fontWeight = FontWeight.Bold)
                                Text("ID: ${animal.id} · ${animal.speciesId.uppercase()} (${animal.breed})")
                                Text("${if (bn) "জন্ম/ক্রয়:" else "DOB/Purchase:"} ${animal.dob.ifBlank { animal.purchaseDate.ifBlank { if (bn) "অজানা — ভেট যাচাই জরুরি" else "Unknown — Vet verification required" } }}")
                                Text("${if (bn) "সম্পন্ন টিকা:" else "Completed Doses:"} ${normalizedVacRecs.size} | ${if (bn) "সক্রিয় রিমাইন্ডার:" else "Active Reminders:"} ${animalVacReminders.size}")
                                if (approvedSchedules.isNotEmpty()) {
                                    HorizontalDivider()
                                    Text(if (bn) "অনুমোদিত ভেট টিকা সময়সূচি:" else "Veterinarian-Approved Schedules:", fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.labelLarge)
                                    approvedSchedules.forEach { sc ->
                                        Text(
                                            "• ${if (bn) sc.vaccineNameBn else sc.vaccineNameEn} (${sc.vaccineId} v${sc.scheduleVersion}): ${sc.eligibleAgeDays}+ দিন · ${sc.source} (${sc.approvalDate})",
                                            style = MaterialTheme.typography.bodySmall
                                        )
                                    }
                                }
                            }
                        }
                    }
                    item {
                        var selectedCatalogId by remember { mutableStateOf(approvedSchedules.firstOrNull()?.vaccineId ?: "") }
                        var vname by remember { mutableStateOf(approvedSchedules.firstOrNull()?.vaccineNameEn ?: "PPR") }
                        var brand by remember { mutableStateOf("") }
                        var batch by remember { mutableStateOf("") }
                        var doseNo by remember { mutableStateOf("1") }
                        var adminDate by remember { mutableStateOf(state.currentInboxDateIso) }
                        var nextDue by remember { mutableStateOf("") }
                        var vetName by remember { mutableStateOf("") }
                        var cost by remember { mutableStateOf("") }
                        var csvPreview by remember { mutableStateOf("") }
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(if (bn) "+ নতুন টিকার ডোজ রেকর্ড করুন (স্বয়ংক্রিয় বুস্টার শিডিউল)" else "+ Record Vaccine Dose (Auto Booster)", fontWeight = FontWeight.Bold)
                                if (approvedSchedules.isNotEmpty()) {
                                    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        items(approvedSchedules) { sc ->
                                            FilterChip(
                                                selected = selectedCatalogId == sc.vaccineId,
                                                onClick = {
                                                    selectedCatalogId = sc.vaccineId
                                                    vname = sc.vaccineNameEn
                                                },
                                                label = { Text(if (bn) sc.vaccineNameBn else sc.vaccineNameEn, maxLines = 1) }
                                            )
                                        }
                                    }
                                }
                                OutlinedTextField(value = vname, onValueChange = { vname = it }, label = { Text(if (bn) "টিকার নাম" else "Vaccine Name") }, modifier = Modifier.fillMaxWidth())
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    OutlinedTextField(value = brand, onValueChange = { brand = it }, label = { Text(if (bn) "ব্র্যান্ড (ঐচ্ছিক)" else "Brand") }, modifier = Modifier.weight(1f))
                                    OutlinedTextField(value = batch, onValueChange = { batch = it }, label = { Text(if (bn) "ব্যাচ নং" else "Batch No") }, modifier = Modifier.weight(1f))
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    OutlinedTextField(value = doseNo, onValueChange = { if (it.all(Char::isDigit)) doseNo = it }, label = { Text(if (bn) "ডোজ #" else "Dose #") }, modifier = Modifier.weight(1f))
                                    OutlinedTextField(value = adminDate, onValueChange = { adminDate = it }, label = { Text(if (bn) "প্রদানের তারিখ" else "Date Given") }, modifier = Modifier.weight(1.5f))
                                }
                                OutlinedTextField(value = nextDue, onValueChange = { nextDue = it }, label = { Text(if (bn) "পরবর্তী তারিখ (ফাঁকা থাকলে স্বয়ংক্রিয়)" else "Next Due (blank = auto)") }, modifier = Modifier.fillMaxWidth())
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    OutlinedTextField(value = vetName, onValueChange = { vetName = it }, label = { Text(if (bn) "ভেট ডাক্তার" else "Vet Name") }, modifier = Modifier.weight(1f))
                                    OutlinedTextField(value = cost, onValueChange = { cost = it }, label = { Text(if (bn) "খরচ (৳)" else "Cost (৳)") }, modifier = Modifier.weight(1f))
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                                    Button(
                                        onClick = {
                                            if (vname.isNotBlank()) {
                                                viewModel.addAnimalVaccination(
                                                    animalId = animal.id,
                                                    vaccineName = vname.trim(),
                                                    nextDueDate = nextDue.trim(),
                                                    dose = "Dose ${doseNo.ifBlank { "1" }}",
                                                    vetName = vetName.trim(),
                                                    cost = cost.toDoubleOrNull() ?: 0.0,
                                                    vaccineId = selectedCatalogId,
                                                    brandName = brand.trim(),
                                                    batchNumber = batch.trim(),
                                                    doseNumber = doseNo.toIntOrNull() ?: 1,
                                                    administeredDate = adminDate.trim()
                                                )
                                                brand = ""; batch = ""; cost = ""; nextDue = ""
                                            }
                                        },
                                        modifier = Modifier.weight(1f)
                                    ) { Text(if (bn) "টিকা সংরক্ষণ" else "Save Dose") }
                                    OutlinedButton(
                                        onClick = { csvPreview = viewModel.buildVaccinationReportCsv(animal.id) },
                                        modifier = Modifier.weight(1f)
                                    ) { Text(if (bn) "CSV রিপোর্ট" else "CSV Report") }
                                }
                                if (csvPreview.isNotBlank()) {
                                    Text(csvPreview.take(400), style = MaterialTheme.typography.labelSmall)
                                }
                            }
                        }
                    }
                    items(normalizedVacRecs, key = { it.id }) { v ->
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Text("${v.vaccineName} · ডোজ #${v.doseNumber} · ${v.administeredDate}", fontWeight = FontWeight.Bold)
                                if (v.brandName.isNotBlank() || v.batchNumber.isNotBlank()) {
                                    Text("Brand: ${v.brandName.ifBlank { "-" }} | Batch: ${v.batchNumber.ifBlank { "-" }}", style = MaterialTheme.typography.bodySmall)
                                }
                                Text("Next Due: ${v.nextDueDate.ifBlank { "-" }} · Vet: ${v.vetName.ifBlank { "-" }} · ${FarmCalculators.formatBDT(v.cost)}", style = MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                    if (normalizedVacRecs.isEmpty() && aVacc.isNotEmpty()) {
                        items(aVacc, key = { it.id }) { v ->
                            Card(modifier = Modifier.fillMaxWidth()) {
                                Column(modifier = Modifier.padding(12.dp)) {
                                    Text("${v.vaccineName} · ${v.dateGiven}", fontWeight = FontWeight.Bold)
                                    Text("Next: ${v.nextDueDate.ifBlank { "-" }} · ${FarmCalculators.formatBDT(v.cost)}")
                                }
                            }
                        }
                    }
                }

                12, 13 -> { // Media or Documents
                    item {
                        var title by remember { mutableStateOf("") }
                        var notes by remember { mutableStateOf("") }
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(if (bn) "+ ডকুমেন্ট / মিডিয়া নোট" else "+ Add Document / Media Note", fontWeight = FontWeight.Bold)
                                OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text(if (bn) "শিরোনাম" else "Title") }, modifier = Modifier.fillMaxWidth())
                                OutlinedTextField(value = notes, onValueChange = { notes = it }, label = { Text(if (bn) "বিবরণ" else "Notes") }, modifier = Modifier.fillMaxWidth())
                                Button(onClick = {
                                    if (title.isNotBlank()) {
                                        viewModel.addAnimalDocument(animal.id, title.trim(), if (activeTab == 12) "photo" else "certificate", notes.trim())
                                        title = ""; notes = ""
                                    }
                                }) { Text(if (bn) "সংরক্ষণ" else "Save") }
                            }
                        }
                    }
                    items(aDocs, key = { it.id }) { d ->
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(12.dp)) {
                                Text("${d.title} (${d.docType})", fontWeight = FontWeight.Bold)
                                Text("${d.date} · ${d.notes}")
                            }
                        }
                    }
                }

                14 -> { // Reminders
                    item {
                        var title by remember { mutableStateOf("") }
                        var due by remember { mutableStateOf(FarmCalculators.todayDhaka()) }
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(if (bn) "+ রিমাইন্ডার যোগ" else "+ Add Reminder", fontWeight = FontWeight.Bold)
                                OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text(if (bn) "রিমাইন্ডার" else "Reminder") }, modifier = Modifier.fillMaxWidth())
                                OutlinedTextField(value = due, onValueChange = { due = it }, label = { Text(if (bn) "তারিখ" else "Due Date") }, modifier = Modifier.fillMaxWidth())
                                Button(onClick = {
                                    if (title.isNotBlank()) {
                                        viewModel.addAnimalReminder(animal.id, title.trim(), due.trim())
                                        title = ""
                                    }
                                }) { Text(if (bn) "সংরক্ষণ" else "Save") }
                            }
                        }
                    }
                    items(aRem, key = { it.id }) { r ->
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Row(modifier = Modifier.fillMaxWidth().padding(12.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(r.title, fontWeight = FontWeight.Bold)
                                Text(r.dueDate)
                            }
                        }
                    }
                }

                15 -> { // History / Audit Trail
                    if (aAudit.isEmpty()) {
                        item {
                            Text(if (bn) "এই পশুর কোনো পরিবর্তন লগ নেই।" else "No modification audit logs for this animal yet.")
                        }
                    } else {
                        items(aAudit, key = { it.id }) { log ->
                            Card(modifier = Modifier.fillMaxWidth()) {
                                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                    Text("${log.action} · ${if (log.pinVerified) "✓ PIN Verified" else ""}", fontWeight = FontWeight.Bold)
                                    Text(log.summary)
                                    if (log.oldValue.isNotBlank() || log.newValue.isNotBlank()) {
                                        Text("${log.oldValue} -> ${log.newValue}", style = MaterialTheme.typography.bodySmall)
                                    }
                                    Text(log.timestamp, style = MaterialTheme.typography.labelSmall)
                                }
                            }
                        }
                    }
                }

                9 -> { // Production (milk/offspring summary)
                    item {
                        Card(modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Text(if (bn) "উৎপাদন ও প্রোফাইল তথ্য" else "Production & Profile Info", fontWeight = FontWeight.Bold)
                                Text("${if (bn) "বর্তমান মূল্য:" else "Est. Market Value:"} ${FarmCalculators.formatBDT(animal.estimatedMarketValue)}")
                                Text("${if (bn) "অবস্থান:" else "Location:"} ${animal.location}")
                                Text("${if (bn) "নোট:" else "Notes:"} ${animal.notes.ifBlank { "-" }}")
                            }
                        }
                    }
                }
            }
        }
    }

    if (showEditModal) {
        EditAnimalPinDialog(
            bn = bn,
            animal = animal,
            onDismiss = { showEditModal = false },
            onSave = { newName, newWeight, newStatus, newEst, newLoc, newNotes ->
                showEditModal = false
                viewModel.requestEditAnimal(animal.id, newName, newWeight, newStatus, newEst, newLoc, newNotes)
            }
        )
    }

    if (showFullQrDialog) {
        AlertDialog(
            onDismissRequest = { showFullQrDialog = false },
            title = { Text("${animal.name} (${animal.id})", fontWeight = FontWeight.Bold) },
            text = {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    QrCodeCanvas(content = animal.id, sizeDp = 210)
                    Text(
                        text = "${animal.breed} · ${animal.currentWeightKg} kg · ${animal.status}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = if (bn) "এই QR কোড স্ক্যান করে সরাসরি পশুর প্রোফাইল খোলা যাবে" else "Scan this permanent QR code to open this profile",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            },
            confirmButton = {
                Button(onClick = { showFullQrDialog = false }) {
                    Text(if (bn) "ঠিক আছে" else "Done")
                }
            }
        )
    }
}

@Composable
private fun KpiMiniCard(title: String, value: String, valueColor: Color, modifier: Modifier = Modifier) {
    Card(modifier = modifier.border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(12.dp))) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(title, style = MaterialTheme.typography.bodySmall)
            Text(value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = valueColor)
        }
    }
}

@Composable
fun FinanceScreen(
    state: AndroidFarmUiState,
    onAddTx: (String, String, Double, String) -> Unit,
    onDeleteTx: (String) -> Unit
) {
    val bn = state.language == AppLanguage.BN
    var kind by remember { mutableStateOf("expense") }
    var category by remember { mutableStateOf("খাদ্য খরচ") }
    var amount by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }

    LazyColumn(
        modifier = Modifier.fillMaxSize().imePadding(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            Text(if (bn) "আয়-ব্যয় ও হিসাব" else "Finance & Accounting", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            Row(verticalAlignment = Alignment.CenterVertically) {
                RadioButton(selected = kind == "income", onClick = { kind = "income" })
                Text(if (bn) "আয়" else "Income")
                RadioButton(selected = kind == "expense", onClick = { kind = "expense" })
                Text(if (bn) "ব্যয়" else "Expense")
            }
            OutlinedTextField(value = category, onValueChange = { category = it }, label = { Text(if (bn) "খাত" else "Category") }, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(value = amount, onValueChange = { amount = it }, label = { Text(if (bn) "টাকা (৳)" else "Amount (৳)") }, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(value = note, onValueChange = { note = it }, label = { Text(if (bn) "বিবরণ" else "Note") }, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(8.dp))
            Button(
                onClick = {
                    val amt = amount.toDoubleOrNull() ?: 0.0
                    if (amt > 0.0) {
                        onAddTx(kind, category, amt, note)
                        amount = ""
                        note = ""
                    }
                },
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(if (bn) "হিসাব যোগ করুন" else "Save Entry")
            }
        }
        items(state.finance.filter { it.farmId == state.activeFarmId }, key = { it.id }) { tx ->
            Card(modifier = Modifier.fillMaxWidth()) {
                Row(modifier = Modifier.fillMaxWidth().padding(14.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("[${tx.kind}] ${tx.category} — ${FarmCalculators.formatBDT(tx.amount)}", fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text("${tx.description} (${tx.date})", maxLines = 2, overflow = TextOverflow.Ellipsis)
                    }
                    IconButton(onClick = { onDeleteTx(tx.id) }) {
                        Icon(FarmIcons.Delete, contentDescription = "Delete", tint = MaterialTheme.colorScheme.error)
                    }
                }
            }
        }
    }
}

@Composable
fun SettingsAndAiScreen(
    state: AndroidFarmUiState,
    viewModel: FarmViewModel,
    jumpToIndex: Int = 0,
    jumpPulse: Int = 0,
    onOpenFinance: () -> Unit = {}
) {
    val bn = state.language == AppLanguage.BN
    val dark = isFarmDarkTheme()
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()
    LaunchedEffect(jumpToIndex, jumpPulse) {
        if (jumpPulse > 0 && jumpToIndex in 0..12) {
            listState.animateScrollToItem(jumpToIndex)
        }
    }

    var geminiKey by remember { mutableStateOf("") }
    var grokKey by remember { mutableStateOf("") }
    var owKey by remember { mutableStateOf("") }
    var customUrl by remember { mutableStateOf("") }
    var customKey by remember { mutableStateOf("") }
    var prompt by remember { mutableStateOf("") }

    // Change Security PIN form
    var currentPin by remember { mutableStateOf("") }
    var newPin by remember { mutableStateOf("") }
    var confirmNewPin by remember { mutableStateOf("") }
    var showChangePins by remember { mutableStateOf(false) }
    var changePinFeedback by remember { mutableStateOf("") }
    var exportPreview by remember { mutableStateOf("") }

    LazyColumn(
        state = listState,
        modifier = Modifier.fillMaxSize().imePadding(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Index 0: Quick-jump chip row
        item {
            val jumps = if (bn) listOf(
                1 to "AI পরামর্শক",
                2 to "রিমাইন্ডার",
                3 to "সিমুলেটর",
                4 to "রিপোর্ট",
                5 to "সেটিংস",
                6 to "নিরাপত্তা",
                8 to "API"
            ) else listOf(
                1 to "AI Advisor",
                2 to "Reminders",
                3 to "Simulator",
                4 to "Reports",
                5 to "Settings",
                6 to "Security",
                8 to "API"
            )
            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                items(jumps) { (idx, lbl) ->
                    FilterChip(
                        selected = false,
                        onClick = { scope.launch { listState.animateScrollToItem(idx) } },
                        label = { Text(lbl, fontSize = 12.sp, maxLines = 1) }
                    )
                }
                item {
                    FilterChip(
                        selected = false,
                        onClick = onOpenFinance,
                        label = { Text(if (bn) "আয়-ব্যয়" else "Finance", fontSize = 12.sp, maxLines = 1) }
                    )
                }
            }
        }

        // Index 1: Single AI Advisor Card
        item {
            var offlineGroundedReply by remember { mutableStateOf("") }
            val quickPrompts = if (bn) listOf(
                "আজকে কয়টি টিকা বাকি ও কী কী করণীয়?",
                "কোন পশুগুলো কোয়ারেন্টাইনে আছে?",
                "নতুন ৫টি ছাগল যোগ করলে খরচ কেমন বাড়বে?",
                "খামারের চলতি মাসের আয়-ব্যয় বিশ্লেষণ দাও"
            ) else listOf(
                "Which vaccines are due or overdue today?",
                "Which animals are in quarantine?",
                "Estimate cost of adding 5 goats",
                "Summarize monthly finance and feed"
            )
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(if (bn) "AI খামার ও স্বাস্থ্য পরামর্শক" else "AI Farm & Health Advisor", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(quickPrompts) { qp ->
                            FilterChip(
                                selected = prompt == qp,
                                onClick = {
                                    prompt = qp
                                    offlineGroundedReply = AiAssistant.answerOfflineGrounded(state, qp, state.currentInboxDateIso)
                                },
                                label = { Text(qp, maxLines = 1) }
                            )
                        }
                    }
                    OutlinedTextField(
                        value = prompt,
                        onValueChange = { prompt = it },
                        label = { Text(if (bn) "প্রশ্ন লিখুন..." else "Ask a question...") },
                        modifier = Modifier.fillMaxWidth()
                    )
                    val selectedGemini = if (state.aiProvider == "gemini" && state.aiModel.isNotBlank()) state.aiModel else "gemini-2.5-flash"
                    val selectedGrok = if (state.aiProvider == "grok" && state.aiModel.isNotBlank()) state.aiModel else "grok-3-mini"
                    OutlinedButton(
                        onClick = {
                            val q = prompt.ifBlank { "daily summary" }
                            offlineGroundedReply = AiAssistant.answerOfflineGrounded(state, q, state.currentInboxDateIso)
                        },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Text(if (bn) "তাৎক্ষণিক অফলাইন ডাটাবেস উত্তর পান" else "Get Instant Grounded Offline Answer")
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        Button(onClick = { viewModel.askAi("gemini", selectedGemini, prompt) }, enabled = !state.aiLoading, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = FarmPalette.Primary)) {
                            Text("Gemini", color = Color.White, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        Button(onClick = { viewModel.askAi("grok", selectedGrok, prompt) }, enabled = !state.aiLoading, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = FarmPalette.Primary)) {
                            Text("Grok", color = Color.White, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        Button(onClick = { viewModel.askAi("custom", "gpt-4o-mini", prompt) }, enabled = !state.aiLoading, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = FarmPalette.Primary)) {
                            Text("Custom", color = Color.White, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                    if (offlineGroundedReply.isNotBlank()) {
                        Text(offlineGroundedReply, style = MaterialTheme.typography.bodySmall)
                    }
                    if (state.aiAnswer.isNotBlank()) {
                        HorizontalDivider()
                        Text(state.aiAnswer, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
        // Index 2
        item {
            ReminderAndVoiceSettingsCard(state = state, viewModel = viewModel, bn = bn)
        }
        item {
            GrowthSimulatorAndSpeciesCard(state = state, viewModel = viewModel, bn = bn)
        }
        item {
            ReportsAndBackupCard(state = state, viewModel = viewModel, bn = bn)
        }

        item {
            Text(if (bn) "সেটিংস, নিরাপত্তা ও AI" else "Settings, Security & AI", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            Row(verticalAlignment = Alignment.CenterVertically) {
                RadioButton(selected = state.language == AppLanguage.BN, onClick = { viewModel.setLanguage(AppLanguage.BN) })
                Text("বাংলা")
                RadioButton(selected = state.language == AppLanguage.EN, onClick = { viewModel.setLanguage(AppLanguage.EN) })
                Text("English")
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                RadioButton(selected = state.theme == ThemeMode.SYSTEM, onClick = { viewModel.setTheme(ThemeMode.SYSTEM) })
                Text("System")
                RadioButton(selected = state.theme == ThemeMode.LIGHT, onClick = { viewModel.setTheme(ThemeMode.LIGHT) })
                Text("Light")
                RadioButton(selected = state.theme == ThemeMode.DARK, onClick = { viewModel.setTheme(ThemeMode.DARK) })
                Text("Dark")
            }
        }

        // Mandatory Master PIN Security Card (NO Disable Toggle)
        item {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text("Master Security PIN", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f).padding(end = 8.dp))
                        Text(
                            if (state.pinConfigured) (if (bn) "সক্রিয় (বাধ্যতামূলক)" else "Active (Mandatory)") else (if (bn) "সেট করা নেই" else "Not Set"),
                            color = if (state.pinConfigured) Color(0xFF16A34A) else Color(0xFFD97706),
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            softWrap = false
                        )
                    }
                    Text(
                        if (bn) "Edit ও Delete কাজ সুরক্ষিত রাখতে Master PIN বাধ্যতামূলক (বন্ধ করার কোনো সুইচ নেই)।"
                        else "Master PIN is mandatory for Edit/Delete operations and cannot be disabled.",
                        style = MaterialTheme.typography.bodySmall
                    )

                    if (!state.pinConfigured) {
                        Button(onClick = { viewModel.openCreateOrRecoverPinModal(PinModalMode.CREATE) }, modifier = Modifier.fillMaxWidth()) {
                            Text("Create Security PIN")
                        }
                    } else {
                        HorizontalDivider()
                        Text("Change Security PIN", fontWeight = FontWeight.SemiBold)
                        OutlinedTextField(
                            value = currentPin,
                            onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) currentPin = it },
                            label = { Text(if (bn) "বর্তমান PIN" else "Current PIN") },
                            visualTransformation = if (showChangePins) VisualTransformation.None else PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = newPin,
                            onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) newPin = it },
                            label = { Text(if (bn) "নতুন PIN (৪ বা ৬ সংখ্যা)" else "New PIN (4 or 6 digits)") },
                            visualTransformation = if (showChangePins) VisualTransformation.None else PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = confirmNewPin,
                            onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) confirmNewPin = it },
                            label = { Text(if (bn) "PIN আবার দিন" else "Confirm New PIN") },
                            visualTransformation = if (showChangePins) VisualTransformation.None else PasswordVisualTransformation(),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                            modifier = Modifier.fillMaxWidth()
                        )
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Checkbox(checked = showChangePins, onCheckedChange = { showChangePins = it })
                            Text(if (bn) "PIN দেখুন" else "Show PIN")
                        }
                        if (changePinFeedback.isNotBlank()) {
                            Text(changePinFeedback, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.primary)
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = {
                                    if (newPin != confirmNewPin) {
                                        changePinFeedback = if (bn) "নতুন PIN মেলেনি" else "New PINs do not match"
                                    } else {
                                        viewModel.changeMasterPinDirect(currentPin, newPin)
                                            .onSuccess {
                                                currentPin = ""; newPin = ""; confirmNewPin = ""
                                                changePinFeedback = if (bn) "✓ Security PIN পরিবর্তন সম্পন্ন" else "✓ Security PIN updated"
                                            }
                                            .onFailure { err ->
                                                changePinFeedback = err.message ?: "Error"
                                            }
                                    }
                                },
                                enabled = currentPin.length >= 4 && (newPin.length == 4 || newPin.length == 6)
                            ) { Text("Change PIN") }
                            OutlinedButton(onClick = { viewModel.openCreateOrRecoverPinModal(PinModalMode.RECOVER) }) {
                                Text(if (bn) "PIN রিকভার" else "Recover PIN")
                            }
                        }
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text(if (bn) "অ্যাপ চালু করার সময় PIN লক" else "App Startup Lock")
                            Switch(checked = state.appLockEnabled, onCheckedChange = { viewModel.setAppLockEnabled(it) })
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { exportPreview = viewModel.buildSanitizedExportJson() }) {
                            Text(if (bn) "Sanitized JSON দেখুন" else "Sanitized Export")
                        }
                        OutlinedButton(onClick = { viewModel.requestFactoryReset() }) {
                            Text(if (bn) "ফ্যাক্টরি রিসেট (PIN)" else "Reset (PIN)", color = MaterialTheme.colorScheme.error)
                        }
                    }
                    if (exportPreview.isNotBlank()) {
                        Text(exportPreview.take(400), style = MaterialTheme.typography.labelSmall)
                    }
                }
            }
        }

        // Security Audit Log Preview
        item {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(if (bn) "অডিট লগ (${state.auditLogs.size})" else "Security Audit Log (${state.auditLogs.size})", fontWeight = FontWeight.Bold)
                    if (state.auditLogs.isEmpty()) {
                        Text(if (bn) "এখনো কোনো পরিবর্তন রেকর্ড হয়নি।" else "No audit entries yet.", style = MaterialTheme.typography.bodySmall)
                    } else {
                        state.auditLogs.take(6).forEach { log ->
                            Text("• [${log.action}] ${log.summary} ${if (log.pinVerified) "✓PIN" else ""}", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }
        }

        // API & Integrations Header + Cards matching Visual Mockup
        item {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.padding(top = 4.dp)
            ) {
                Icon(FarmIcons.Settings, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
                Text("API & Integrations", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            }
            if (state.apiTestStatus.isNotBlank()) {
                Spacer(modifier = Modifier.height(6.dp))
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.4f))
                ) {
                    Text(
                        text = state.apiTestStatus,
                        modifier = Modifier.padding(12.dp),
                        color = MaterialTheme.colorScheme.onPrimaryContainer,
                        fontWeight = FontWeight.SemiBold,
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }
        }

        // Google Gemini Integration Card
        item {
            var geminiModel by remember { mutableStateOf("gemini-2.5-flash") }
            ApiIntegrationCard(
                title = "Google Gemini",
                subtitle = "AI Chat, Health & Image Analysis",
                icon = FarmIcons.Sparkle,
                configured = state.geminiConfigured,
                keyValue = geminiKey,
                onKeyChange = { geminiKey = it },
                keyLabel = "Gemini API Key",
                modelOptions = listOf("gemini-2.5-flash", "gemini-2.5-pro"),
                selectedModel = geminiModel,
                onSelectModel = { geminiModel = it; viewModel.setAiModel("gemini", it) },
                testing = state.apiTestingProvider == "gemini",
                onSave = {
                    if (geminiKey.isNotBlank()) {
                        viewModel.saveDeviceSecret("gemini_api_key", geminiKey)
                        geminiKey = ""
                    }
                },
                onTest = { viewModel.testApiConnection("gemini", geminiModel) },
                onRemove = { viewModel.removeDeviceSecret("gemini_api_key") }
            )
        }

        // Grok AI Integration Card
        item {
            var grokModel by remember { mutableStateOf("grok-3-mini") }
            ApiIntegrationCard(
                title = "Grok AI",
                subtitle = "AI Farm Advisor & Analytics",
                icon = FarmIcons.Sparkle,
                configured = state.grokConfigured,
                keyValue = grokKey,
                onKeyChange = { grokKey = it },
                keyLabel = "xAI API Key",
                modelOptions = listOf("grok-3-mini", "grok-3"),
                selectedModel = grokModel,
                onSelectModel = { grokModel = it; viewModel.setAiModel("grok", it) },
                testing = state.apiTestingProvider == "grok",
                onSave = {
                    if (grokKey.isNotBlank()) {
                        viewModel.saveDeviceSecret("xai_api_key", grokKey)
                        grokKey = ""
                    }
                },
                onTest = { viewModel.testApiConnection("grok", grokModel) },
                onRemove = { viewModel.removeDeviceSecret("xai_api_key") }
            )
        }

        // OpenWeatherMap Integration Card
        item {
            ApiIntegrationCard(
                title = "OpenWeatherMap",
                subtitle = "Live Weather & Heat Stress Forecast",
                icon = FarmIcons.Sun,
                configured = state.openWeatherConfigured,
                configuredLabel = if (state.openWeatherConfigured) "Connected ✓" else "Open-Meteo Ready",
                keyValue = owKey,
                onKeyChange = { owKey = it },
                keyLabel = "OpenWeatherMap API Key",
                testing = state.apiTestingProvider == "openweather",
                onSave = {
                    if (owKey.isNotBlank()) {
                        viewModel.saveDeviceSecret("openweather_api_key", owKey)
                        owKey = ""
                    }
                },
                onTest = { viewModel.testApiConnection("openweather") },
                onRemove = { viewModel.removeDeviceSecret("openweather_api_key") }
            )
        }

        // Custom OpenAI-Compatible API Card
        item {
            var showCustomKey by remember { mutableStateOf(false) }
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Top) {
                        Row(horizontalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.weight(1f)) {
                            Box(
                                modifier = Modifier
                                    .size(44.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(if (dark) Color(0xFF134E4A) else Color(0xFFCCFBF1)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(FarmIcons.Cloud, contentDescription = null, tint = if (dark) Color(0xFF5EEAD4) else Color(0xFF0F5132))
                            }
                            Column {
                                Text("Custom OpenAI API", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                                Text("OpenAI-Compatible Endpoint", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                        Text(
                            text = if (state.customAiConfigured) "Connected ✓" else "Not configured",
                            color = if (state.customAiConfigured) Color(0xFF16A34A) else MaterialTheme.colorScheme.onSurfaceVariant,
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                    OutlinedTextField(
                        value = customUrl,
                        onValueChange = { customUrl = it },
                        label = { Text("Endpoint URL") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = customKey,
                        onValueChange = { customKey = it },
                        label = { Text("Bearer Key") },
                        singleLine = true,
                        visualTransformation = if (showCustomKey) VisualTransformation.None else PasswordVisualTransformation(),
                        trailingIcon = {
                            IconButton(onClick = { showCustomKey = !showCustomKey }) {
                                Icon(if (showCustomKey) FarmIcons.Visibility else FarmIcons.VisibilityOff, contentDescription = null)
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = {
                                viewModel.saveDeviceSecret("custom_ai_url", customUrl)
                                viewModel.saveDeviceSecret("custom_ai_key", customKey)
                                customKey = ""
                            },
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF075E45))
                        ) { Text("Save", color = Color.White, fontWeight = FontWeight.Bold) }
                        OutlinedButton(
                            onClick = { viewModel.testApiConnection("custom") },
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(12.dp)
                        ) { Text(if (state.apiTestingProvider == "custom") "Testing..." else "Test Connection", color = MaterialTheme.colorScheme.onSurface) }
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text("Stored in Android Keystore AES-GCM", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        TextButton(onClick = {
                            viewModel.removeDeviceSecret("custom_ai_url")
                            viewModel.removeDeviceSecret("custom_ai_key")
                        }) { Text("Remove", color = MaterialTheme.colorScheme.error) }
                    }
                }
            }
        }

    }
}

@Composable
private fun ApiIntegrationCard(
    title: String,
    subtitle: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    configured: Boolean,
    configuredLabel: String = if (configured) "Connected ✓" else "Not configured",
    keyValue: String,
    onKeyChange: (String) -> Unit,
    keyLabel: String,
    modelOptions: List<String> = emptyList(),
    selectedModel: String = "",
    onSelectModel: (String) -> Unit = {},
    testing: Boolean,
    onSave: () -> Unit,
    onTest: () -> Unit,
    onRemove: () -> Unit
) {
    var showKey by remember { mutableStateOf(false) }

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.weight(1f)) {
                    Box(
                        modifier = Modifier
                            .size(44.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(MaterialTheme.colorScheme.primaryContainer),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimaryContainer)
                    }
                    Column {
                        Text(title, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                        Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    if (configured) {
                        Icon(FarmIcons.CheckCircle, contentDescription = null, tint = Color(0xFF16A34A), modifier = Modifier.size(16.dp))
                    }
                    Text(
                        text = configuredLabel,
                        color = if (configured) Color(0xFF16A34A) else MaterialTheme.colorScheme.onSurfaceVariant,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }

            OutlinedTextField(
                value = keyValue,
                onValueChange = onKeyChange,
                label = { Text(keyLabel) },
                singleLine = true,
                visualTransformation = if (showKey) VisualTransformation.None else PasswordVisualTransformation(),
                trailingIcon = {
                    IconButton(onClick = { showKey = !showKey }) {
                        Icon(if (showKey) FarmIcons.Visibility else FarmIcons.VisibilityOff, contentDescription = null)
                    }
                },
                modifier = Modifier.fillMaxWidth()
            )

            if (modelOptions.isNotEmpty()) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    modelOptions.forEach { m ->
                        FilterChip(
                            selected = selectedModel == m,
                            onClick = { onSelectModel(m) },
                            label = { Text(m, style = MaterialTheme.typography.labelSmall) }
                        )
                    }
                }
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(
                    onClick = onSave,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF075E45))
                ) {
                    Text("Save", color = Color.White, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                OutlinedButton(
                    onClick = onTest,
                    enabled = !testing,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text(if (testing) "Testing..." else "Test Connection", color = MaterialTheme.colorScheme.onSurface, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Get API Configuration (Keystore AES-GCM)", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                TextButton(onClick = onRemove) {
                    Text("Remove", color = MaterialTheme.colorScheme.error, fontWeight = FontWeight.SemiBold, maxLines = 1)
                }
            }
        }
    }
}
