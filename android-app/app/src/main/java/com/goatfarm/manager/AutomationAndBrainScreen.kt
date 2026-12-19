package com.goatfarm.manager

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat

/**
 * Native Jetpack Compose Screen wiring:
 * - §133/138 Monitor & Recovery + Multi-Farm Creator
 * - §113–130 Linked Vaccination & Deworming Reviews (Wave 2021 safety gate)
 * - §13/82 Dental Age + Native Offline-Preferred Bengali Microphone Voice Parser
 * - §131/134 30-Day Dry-Run Rule Preview & FEFO Stock Reservation
 * - §135/136 Withdrawal Safety, Read-Only QR Verify, Bengali PDF Invoice & QR Print Sheet
 * - §132/137 Smart Correction & MAPE Accuracy Gate
 * - §88 Safety-Locked Custom Automation Rule Editor (Room persisted)
 */
@Composable
fun AutomationAndBrainScreen(
    state: AndroidFarmUiState,
    onRunReminderSync: () -> Unit,
    onOpenQrScanner: () -> Unit,
    onOpenAnimalProfile: (String) -> Unit,
    onSaveCustomRule: (CustomAutomationRule) -> Unit = {},
    onDeleteCustomRule: (String) -> Unit = {},
    onCreateFarm: (name: String, address: String, owner: String) -> Unit = { _, _, _ -> }
) {
    val ctx = LocalContext.current
    val bn = state.language == AppLanguage.BN
    val todayIso = state.currentInboxDateIso.ifBlank { FarmCalculators.todayDhaka() }
    val farmId = state.activeFarmId
    val activeFarm = remember(state.farms, farmId) {
        state.farms.firstOrNull { it.id == farmId }
    }
    val farmAnimals = remember(state.animals, farmId) {
        state.animals.filter { it.farmId == farmId && !it.archived }
    }
    val farmReminders = remember(state.reminderItems, farmId) {
        state.reminderItems.filter { it.farmId == farmId }
    }
    val farmInventory = remember(state.inventory, farmId) {
        state.inventory.filter { it.farmId == farmId }
    }
    val farmFinance = remember(state.finance, farmId) {
        state.finance.filter { it.farmId == farmId }
    }

    var selectedTab by remember { mutableIntStateOf(0) }
    val tabs = remember(bn) {
        if (bn) {
            listOf(
                "১৩৮ মনিটর",
                "১১৩–১৩০ স্বাস্থ্য",
                "বাংলা ভয়েস",
                "১৩১/১৩৪ প্রিভিউ",
                "QR ও PDF",
                "১৩২/১৩৭ হিসাব",
                "৮৮ রুল এডিটর"
            )
        } else {
            listOf(
                "138 Monitor",
                "113–130 Health",
                "Bengali Voice",
                "131/134 Preview",
                "QR & PDF",
                "132/137 Accuracy",
                "88 Rule Editor"
            )
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .testTag("automation_brain_screen")
    ) {
        LazyRow(
            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            items(tabs.indices.toList()) { idx ->
                FilterChip(
                    selected = selectedTab == idx,
                    onClick = { selectedTab = idx },
                    label = { Text(tabs[idx], maxLines = 1, softWrap = false) },
                    modifier = Modifier.testTag("automation_tab_$idx")
                )
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            when (selectedTab) {
                0 -> {
                    item {
                        val lastOk = state.notificationLogs.firstOrNull()?.deliveredAtIso?.take(10)
                            ?: todayIso
                        val alerts = farmReminders.map { r ->
                            AdvancedAutomationEngines.CandidateAlert(
                                key = "${r.animalId}|${r.category}|${r.originalDueDate}",
                                title = if (bn) r.titleBn else r.titleEn,
                                dueDateIso = r.activeDueDate,
                                completed = r.status == ReminderStatus.COMPLETED.name,
                                cancelled = r.status == ReminderStatus.CANCELLED.name
                            )
                        }
                        val recovery = remember(lastOk, todayIso, alerts) {
                            AdvancedAutomationEngines.buildMissedReminderSummary(lastOk, todayIso, alerts)
                        }
                        var newFarmName by remember { mutableStateOf("") }
                        var newFarmAddr by remember { mutableStateOf("") }
                        var newFarmOwner by remember { mutableStateOf("") }

                        SectionCard(
                            title = if (bn) "১৩৮ ও ১৩৩. অটোমেশন মনিটর ও রিকভারি" else "138 & 133. Automation Health & Recovery"
                        ) {
                            Text(
                                text = if (bn) {
                                    "দৈনিক লক্ষ্য: ${state.reminderSettings.notificationHour.toString().padStart(2, '0')}:${state.reminderSettings.notificationMinute.toString().padStart(2, '0')} (${state.reminderSettings.timezoneId}) · লিড উইন্ডো: ${state.reminderSettings.leadDays} দিন"
                                } else {
                                    "Daily target: ${state.reminderSettings.notificationHour.toString().padStart(2, '0')}:${state.reminderSettings.notificationMinute.toString().padStart(2, '0')} (${state.reminderSettings.timezoneId}) · Lead: ${state.reminderSettings.leadDays}d"
                                },
                                style = MaterialTheme.typography.bodySmall
                            )
                            Text(
                                text = if (bn) {
                                    "সক্রিয় পশু: ${farmAnimals.size} · মোট রিমাইন্ডার: ${farmReminders.size} · মিসড দিন: ${recovery.missedDays} · একত্রিত সতর্কতা: ${recovery.consolidatedCount} (ডুপ্লিকেট বাদ: ${recovery.duplicatesSuppressed})"
                                } else {
                                    "Active animals: ${farmAnimals.size} · Reminders: ${farmReminders.size} · Missed days: ${recovery.missedDays} · Consolidated: ${recovery.consolidatedCount} (suppressed: ${recovery.duplicatesSuppressed})"
                                },
                                style = MaterialTheme.typography.bodyMedium
                            )
                            Text(
                                text = if (bn) "অফলাইন ইঞ্জিন: API Key বা ইন্টারনেট ছাড়াই WorkManager চালু থাকে।"
                                else "Offline engine: WorkManager runs without API keys or internet.",
                                color = MaterialTheme.colorScheme.primary,
                                style = MaterialTheme.typography.bodySmall
                            )
                            Button(
                                onClick = onRunReminderSync,
                                modifier = Modifier.fillMaxWidth().testTag("btn_sync_reminders")
                            ) {
                                Text(if (bn) "এখনই টিকা ও কৃমিনাশক রিমাইন্ডার সিঙ্ক করুন" else "Run Vaccination & Deworming Sync Now")
                            }
                        }

                        SectionCard(
                            title = if (bn) "মাল্টি-ফার্ম: নতুন খামার যোগ (${state.farms.size}টি)" else "Multi-Farm: Add New Farm (${state.farms.size})"
                        ) {
                            OutlinedTextField(
                                value = newFarmName,
                                onValueChange = { newFarmName = it },
                                label = { Text(if (bn) "নতুন খামারের নাম" else "New Farm Name") },
                                modifier = Modifier.fillMaxWidth()
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(
                                    value = newFarmAddr,
                                    onValueChange = { newFarmAddr = it },
                                    label = { Text(if (bn) "ঠিকানা" else "Address") },
                                    modifier = Modifier.weight(1f)
                                )
                                OutlinedTextField(
                                    value = newFarmOwner,
                                    onValueChange = { newFarmOwner = it },
                                    label = { Text(if (bn) "মালিক" else "Owner") },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                            OutlinedButton(
                                onClick = {
                                    if (newFarmName.isNotBlank()) {
                                        onCreateFarm(newFarmName, newFarmAddr, newFarmOwner)
                                        newFarmName = ""
                                        newFarmAddr = ""
                                        newFarmOwner = ""
                                    }
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(if (bn) "+ নতুন খামার তৈরি করুন (Room সংরক্ষিত)" else "+ Create New Farm (Room Saved)")
                            }
                        }
                    }
                }

                1 -> {
                    item {
                        val linked = remember(farmId, farmAnimals, farmReminders, todayIso) {
                            LinkedHealthAndBrainEngines.generateLinkedDewormReviewReminders(
                                farmId = farmId,
                                animals = farmAnimals,
                                existingReminders = farmReminders,
                                todayIso = todayIso
                            )
                        }
                        SectionCard(
                            title = if (bn) "১১৩–১৩০. লিংকড টিকা ও কৃমিনাশক রিভিউ" else "113–130. Linked Vaccine & Deworming Review"
                        ) {
                            Text(
                                text = if (bn) {
                                    "সুরক্ষা নীতি: টিকার ১৫ দিন আগে কৃমিনাশক রিভিউ, বাচ্চা ১ মাস ও বড় ২ মাস চক্র। Wave ${LinkedHealthAndBrainEngines.WAVE_MANUAL_YEAR} ম্যানুয়াল অনুযায়ী ওষুধের মাত্রা স্বয়ংক্রিয় নয় (automationAllowed = ${LinkedHealthAndBrainEngines.MEDICAL_AUTOMATION_ALLOWED})।"
                                } else {
                                    "Safety: -15d pre-vaccine review, kid 1m / adult 2m cycle. Wave ${LinkedHealthAndBrainEngines.WAVE_MANUAL_YEAR} manual: dosages are NEVER auto-prescribed (automationAllowed = ${LinkedHealthAndBrainEngines.MEDICAL_AUTOMATION_ALLOWED})."
                                },
                                color = MaterialTheme.colorScheme.error,
                                style = MaterialTheme.typography.bodySmall,
                                modifier = Modifier.testTag("wave_safety_banner")
                            )
                            Text(
                                text = if (bn) "নতুন প্রস্তাবিত (ডুপ্লিকেট মার্জড) রিভিউ কার্ড: ${linked.size}টি"
                                else "Proposed merged review cards: ${linked.size}",
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                    val existingDeworm = farmReminders.filter { it.category == ReminderCategory.DEWORMING.name }
                    items(existingDeworm.take(20), key = { it.id }) { rem ->
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
                        ) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(if (bn) rem.titleBn else rem.titleEn, fontWeight = FontWeight.Bold)
                                Text("${rem.animalId} · ${rem.activeDueDate} · ${rem.status}", style = MaterialTheme.typography.bodySmall)
                                if (rem.notes.isNotBlank()) Text(rem.notes, style = MaterialTheme.typography.labelSmall)
                                OutlinedButton(onClick = { onOpenAnimalProfile(rem.animalId) }) {
                                    Text(if (bn) "প্রোফাইল খুলুন" else "Open Profile")
                                }
                            }
                        }
                    }
                }

                2 -> {
                    item {
                        var dentalPairs by remember { mutableIntStateOf(2) }
                        var voiceText by remember { mutableStateOf("২২ কেজি ৫০০ গ্রাম") }
                        var voiceStatus by remember { mutableStateOf("") }
                        val ageRange = LinkedHealthAndBrainEngines.estimateMonthsFromDentalPairs(dentalPairs)
                        val parsedEntry = NativeBengaliVoiceHelper.parseBengaliEntry(voiceText)

                        val micLauncher = rememberLauncherForActivityResult(
                            ActivityResultContracts.RequestPermission()
                        ) { granted ->
                            if (granted) {
                                voiceStatus = if (bn) "শোনা হচ্ছে (অফলাইন অগ্রাধিকার)..." else "Listening (offline preferred)..."
                                NativeBengaliVoiceHelper.startBengaliListening(
                                    context = ctx,
                                    preferOffline = true,
                                    onResult = { spoken ->
                                        voiceText = spoken
                                        voiceStatus = if (bn) "শনাক্ত হয়েছে: $spoken" else "Recognized: $spoken"
                                    },
                                    onError = { msg -> voiceStatus = msg }
                                )
                            } else {
                                voiceStatus = if (bn) "মাইক্রোফোন অনুমতি দেওয়া হয়নি" else "Microphone permission denied"
                            }
                        }

                        SectionCard(
                            title = if (bn) "১৩ ও ৮২. দাঁত দেখে বয়স ও বাংলা ভয়েস ইনপুট (অফলাইন অগ্রাধিকার)" else "13 & 82. Dental Age & Bengali Voice Input (Offline Preferred)"
                        ) {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                listOf(0, 1, 2, 3, 4).forEach { p ->
                                    FilterChip(
                                        selected = dentalPairs == p,
                                        onClick = { dentalPairs = p },
                                        label = { Text("$p") }
                                    )
                                }
                            }
                            Text(
                                text = if (bn) "Wave p.15 অনুমানকৃত বয়স: ${ageRange.first}–${ageRange.second} মাস (নিশ্চিত DOB কখনো ওভাররাইট করে না)"
                                else "Wave p.15 estimated age: ${ageRange.first}–${ageRange.second} months (never overwrites confirmed DOB)",
                                style = MaterialTheme.typography.bodyMedium
                            )
                            OutlinedTextField(
                                value = voiceText,
                                onValueChange = { voiceText = it },
                                label = { Text(if (bn) "বলুন বা লিখুন (ওজন / ক্রয় / প্রসব)" else "Speak or type (weight / purchase / birth)") },
                                modifier = Modifier.fillMaxWidth()
                            )
                            Button(
                                onClick = {
                                    val ok = ContextCompat.checkSelfPermission(
                                        ctx,
                                        Manifest.permission.RECORD_AUDIO
                                    ) == PackageManager.PERMISSION_GRANTED
                                    if (ok) {
                                        voiceStatus = if (bn) "শোনা হচ্ছে (অফলাইন অগ্রাধিকার)..." else "Listening (offline preferred)..."
                                        NativeBengaliVoiceHelper.startBengaliListening(
                                            context = ctx,
                                            preferOffline = true,
                                            onResult = { spoken ->
                                                voiceText = spoken
                                                voiceStatus = if (bn) "শনাক্ত হয়েছে: $spoken" else "Recognized: $spoken"
                                            },
                                            onError = { msg -> voiceStatus = msg }
                                        )
                                    } else {
                                        micLauncher.launch(Manifest.permission.RECORD_AUDIO)
                                    }
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(if (bn) "মাইক্রোফোনে বাংলা বলুন (Offline bn-BD)" else "Speak Bengali via Microphone (Offline bn-BD)")
                            }
                            if (voiceStatus.isNotBlank()) {
                                Text(voiceStatus, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.primary)
                            }
                            val parsedDesc = when (parsedEntry) {
                                is ParsedBengaliEntry.Weight -> if (bn) "শনাক্তকৃত ওজন: ${parsedEntry.kg} কেজি" else "Parsed Weight: ${parsedEntry.kg} kg"
                                is ParsedBengaliEntry.Purchase -> if (bn) "ক্রয়: ${parsedEntry.qtyKg} কেজি ${parsedEntry.item}, মোট ৳${parsedEntry.totalBdt} (৳${parsedEntry.unitPriceBdt}/কেজি)" else "Purchase: ${parsedEntry.qtyKg} kg, Total ৳${parsedEntry.totalBdt} (৳${parsedEntry.unitPriceBdt}/kg)"
                                is ParsedBengaliEntry.Birth -> if (bn) "প্রসব: ${parsedEntry.offspringCount}টি বাচ্চা (ছেলে: ${parsedEntry.maleCount}, মেয়ে: ${parsedEntry.femaleCount})" else "Birth: ${parsedEntry.offspringCount} kids (${parsedEntry.maleCount}M/${parsedEntry.femaleCount}F)"
                                is ParsedBengaliEntry.Unknown -> if (bn) "ফরম্যাট চেনা যায়নি — উদাহরণ: '২২ কেজি ৫০০ গ্রাম' বা '৩ হাজার টাকা দিয়ে ৫০ কেজি ভুট্টা কিনেছি'" else "Try: '22 kg 500 g'"
                            }
                            Text(parsedDesc, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                        }
                    }
                }

                3 -> {
                    item {
                        var shiftDaysText by remember { mutableStateOf("7") }
                        var itemQuery by remember { mutableStateOf(farmInventory.firstOrNull()?.name ?: "PPR") }
                        var reqQtyText by remember { mutableStateOf("10") }
                        val shiftDays = shiftDaysText.toLongOrNull() ?: 0L
                        val previewTasks = farmReminders.filter { !SmartReminderEngine.isTerminalStatus(it.status) }
                            .map {
                                AdvancedAutomationEngines.PreviewTask(
                                    key = it.id,
                                    animalId = it.animalId,
                                    speciesId = it.speciesId,
                                    title = it.titleEn,
                                    dueDateIso = it.activeDueDate
                                )
                            }
                        val preview = AdvancedAutomationEngines.previewRuleChange30Days(
                            tasks = previewTasks,
                            shiftDays = shiftDays,
                            cancelOverdue = false,
                            todayIso = todayIso
                        )
                        val lots = farmInventory.map {
                            AdvancedAutomationEngines.StockLot(
                                inventoryId = it.id,
                                itemName = it.name,
                                quantity = it.quantity.toInt(),
                                expiryDateIso = it.expiryDate
                            )
                        }
                        val fefo = AdvancedAutomationEngines.reserveStockFefo(
                            groupKey = "DRY-RUN-$todayIso",
                            itemName = itemQuery,
                            requestedQty = reqQtyText.toIntOrNull() ?: 0,
                            lots = lots,
                            existingReservations = emptyList(),
                            todayIso = todayIso
                        )

                        SectionCard(
                            title = if (bn) "১৩১. ৩০ দিনের Dry-Run প্রিভিউ (ডেটা পরিবর্তন হয় না)" else "131. 30-Day Dry-Run Rule Preview"
                        ) {
                            OutlinedTextField(
                                value = shiftDaysText,
                                onValueChange = { shiftDaysText = it },
                                label = { Text(if (bn) "দিন শিফট (±)" else "Shift days (±)") },
                                modifier = Modifier.fillMaxWidth()
                            )
                            Text(
                                text = if (bn) {
                                    "পরিবর্তন হবে: ${preview.changedCount}টি · প্রভাবিত পশু: ${preview.affectedAnimalIds.size} · বাজেট অনুমান: ৳${preview.estimatedBudgetBdt} · লাইভ ডেটায় প্রয়োগ = ${preview.appliedToLiveData}"
                                } else {
                                    "Changed: ${preview.changedCount} · Affected animals: ${preview.affectedAnimalIds.size} · Est budget: ৳${preview.estimatedBudgetBdt} · appliedToLiveData = ${preview.appliedToLiveData}"
                                },
                                modifier = Modifier.testTag("preview_result_text")
                            )
                        }

                        SectionCard(
                            title = if (bn) "১৩৪. FEFO স্টক রিজার্ভেশন (মেয়াদ অনুযায়ী)" else "134. FEFO Stock Reservation"
                        ) {
                            OutlinedTextField(
                                value = itemQuery,
                                onValueChange = { itemQuery = it },
                                label = { Text(if (bn) "স্টক পণ্যের নাম" else "Stock item name") },
                                modifier = Modifier.fillMaxWidth()
                            )
                            OutlinedTextField(
                                value = reqQtyText,
                                onValueChange = { reqQtyText = it },
                                label = { Text(if (bn) "প্রয়োজনীয় পরিমাণ" else "Requested qty") },
                                modifier = Modifier.fillMaxWidth()
                            )
                            Text(
                                text = if (bn) "রিজার্ভযোগ্য: ${fefo.reservedQty} · ঘাটতি: ${fefo.shortageQty}"
                                else "Reservable: ${fefo.reservedQty} · Shortage: ${fefo.shortageQty}",
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                }

                4 -> {
                    item {
                        var scannedInput by remember { mutableStateOf(farmAnimals.firstOrNull()?.id ?: "") }
                        var pdfStatus by remember { mutableStateOf("") }
                        val knownIds = farmAnimals.map { it.id }.toSet()
                        val (qrStatus, mutated) = AdvancedAutomationEngines.verifyQrTaskReadOnly(
                            scannedId = scannedInput,
                            knownAnimalIds = knownIds,
                            expectedAnimalId = farmAnimals.firstOrNull()?.id,
                            taskAlreadyCompleted = false
                        )
                        val wdEntries = state.health.filter { it.farmId == farmId }.map {
                            AdvancedAutomationEngines.WithdrawalEntry(
                                productName = it.medicineName.ifBlank { it.diseaseName },
                                lastAdministeredIso = it.startDate.ifBlank { todayIso },
                                withdrawalDays = null
                            )
                        }
                        val wdStatus = if (wdEntries.isEmpty()) {
                            AdvancedAutomationEngines.WithdrawalStatus.SAFE
                        } else {
                            AdvancedAutomationEngines.evaluateWithdrawalSafety(wdEntries, todayIso)
                        }

                        SectionCard(
                            title = if (bn) "১৩৫. বিক্রয় Withdrawal ও ১৩৬. Read-Only QR যাচাই" else "135. Withdrawal Safety & 136. Read-Only QR Verify"
                        ) {
                            Text(
                                text = if (bn) "Withdrawal অবস্থা: ${wdStatus.name} (অজানা কখনো ০ ধরা হয় না)"
                                else "Withdrawal: ${wdStatus.name} (unknown != 0)",
                                fontWeight = FontWeight.SemiBold,
                                color = if (wdStatus == AdvancedAutomationEngines.WithdrawalStatus.SAFE) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.error
                            )
                            OutlinedTextField(
                                value = scannedInput,
                                onValueChange = { scannedInput = it },
                                label = { Text(if (bn) "QR / স্থায়ী ID" else "QR / Permanent ID") },
                                modifier = Modifier.fillMaxWidth()
                            )
                            Text(
                                text = if (bn) "ফলাফল: ${qrStatus.name} · mutatedTaskState = $mutated"
                                else "Result: ${qrStatus.name} · mutatedTaskState = $mutated"
                            )
                            Button(onClick = onOpenQrScanner, modifier = Modifier.fillMaxWidth()) {
                                Text(if (bn) "ক্যামেরায় QR / বারকোড স্ক্যান করুন" else "Open Camera QR / Barcode Scanner")
                            }
                        }

                        SectionCard(
                            title = if (bn) "বাংলা PDF ইনভয়েস ও QR ট্যাগ প্রিন্ট শিট" else "Bengali PDF Invoice & QR Tag Print Sheet"
                        ) {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(
                                    onClick = {
                                        runCatching {
                                            val f = NativeBengaliPdfEngine.generateFinanceInvoicePdf(
                                                context = ctx,
                                                farmName = activeFarm?.name ?: "Tushar Green Agro",
                                                invoiceId = "INV-$todayIso",
                                                dateIso = todayIso,
                                                transactions = farmFinance,
                                                bn = bn
                                            )
                                            pdfStatus = f.name
                                            NativeBengaliPdfEngine.sharePdf(ctx, f, "Tushar Green Agro Invoice")
                                        }.onFailure { err -> pdfStatus = err.message ?: "PDF error" }
                                    },
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text(if (bn) "ইনভয়েস PDF শেয়ার" else "Share Invoice PDF", maxLines = 1)
                                }
                                OutlinedButton(
                                    onClick = {
                                        runCatching {
                                            val f = NativeBengaliPdfEngine.generateFinanceInvoicePdf(
                                                context = ctx,
                                                farmName = activeFarm?.name ?: "Tushar Green Agro",
                                                invoiceId = "INV-$todayIso",
                                                dateIso = todayIso,
                                                transactions = farmFinance,
                                                bn = bn
                                            )
                                            pdfStatus = f.name
                                            NativeBengaliPdfEngine.printPdf(ctx, f, "TGA Invoice")
                                        }.onFailure { err -> pdfStatus = err.message ?: "Print error" }
                                    },
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text(if (bn) "প্রিন্ট" else "Print", maxLines = 1)
                                }
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(
                                    onClick = {
                                        runCatching {
                                            val f = NativeBengaliPdfEngine.generateAnimalQrTagSheetPdf(
                                                context = ctx,
                                                farmName = activeFarm?.name ?: "Tushar Green Agro",
                                                animals = farmAnimals,
                                                bn = bn
                                            )
                                            pdfStatus = f.name
                                            NativeBengaliPdfEngine.sharePdf(ctx, f, "Tushar Green Agro QR Tags")
                                        }.onFailure { err -> pdfStatus = err.message ?: "PDF error" }
                                    },
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text(if (bn) "QR ট্যাগ শিট PDF" else "QR Tag Sheet PDF", maxLines = 1)
                                }
                                OutlinedButton(
                                    onClick = {
                                        runCatching {
                                            val f = NativeBengaliPdfEngine.generateAnimalQrTagSheetPdf(
                                                context = ctx,
                                                farmName = activeFarm?.name ?: "Tushar Green Agro",
                                                animals = farmAnimals,
                                                bn = bn
                                            )
                                            pdfStatus = f.name
                                            NativeBengaliPdfEngine.printPdf(ctx, f, "TGA QR Tags")
                                        }.onFailure { err -> pdfStatus = err.message ?: "Print error" }
                                    },
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text(if (bn) "প্রিন্ট" else "Print", maxLines = 1)
                                }
                            }
                            if (pdfStatus.isNotBlank()) {
                                Text(pdfStatus, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.primary)
                            }
                        }
                    }
                }

                5 -> {
                    item {
                        val corr = AdvancedAutomationEngines.createSmartCorrection(
                            module = "health",
                            originalRecordId = state.health.firstOrNull()?.id ?: "HLT-DEMO",
                            reason = "Vet review adjustment",
                            stockDeltaQty = -1.0,
                            costDeltaBdt = 120.0,
                            actorRole = state.activeRole.name.lowercase(),
                            pinVerified = state.appUnlocked
                        )
                        val samplePairs = listOf(10.0 to 10.5, 20.0 to 21.0, 15.0 to 14.2)
                        val acc = AdvancedAutomationEngines.evaluatePredictionAccuracy(samplePairs)

                        SectionCard(
                            title = if (bn) "১৩২. স্মার্ট কারেকশন (Idempotent)" else "132. Smart Correction (Idempotent)"
                        ) {
                            Text("Key: ${corr.idempotencyKey}", style = MaterialTheme.typography.bodySmall)
                            Text("Status: ${corr.approvalStatus} · requiresApproval = ${corr.requiresApproval}")
                        }
                        SectionCard(
                            title = if (bn) "১৩৭. পূর্বাভাস সঠিকতা (MAPE Gate)" else "137. Prediction Accuracy (MAPE Gate)"
                        ) {
                            Text(
                                text = if (bn) {
                                    "নমুনা: ${acc.sampleCount} · MAPE: ${acc.mapePct}% · মান: ${acc.reliability} · Auto-Plan অনুমোদিত: ${acc.autoPlanAllowed}"
                                } else {
                                    "Samples: ${acc.sampleCount} · MAPE: ${acc.mapePct}% · Reliability: ${acc.reliability} · Auto-Plan allowed: ${acc.autoPlanAllowed}"
                                }
                            )
                        }
                    }
                }

                6 -> {
                    item {
                        var ruleName by remember { mutableStateOf("") }
                        var ruleMetric by remember { mutableStateOf("low_stock_qty") }
                        var ruleThreshold by remember { mutableStateOf("1") }
                        val evalResults = remember(state.customRules, state) {
                            CustomAutomationRuleEngine.evaluateAll(state.customRules, state)
                        }

                        SectionCard(
                            title = if (bn) "৮৮. কাস্টম অটোমেশন রুল এডিটর (Safety-Locked)" else "88. Custom Automation Rule Editor (Safety-Locked)"
                        ) {
                            Text(
                                text = if (bn) "মেডিকেল ডোজ সংক্রান্ত কোনো নিয়ম কখনো স্বয়ংক্রিয়ভাবে অনুমোদিত হয় না (safetyLocked = true)।"
                                else "Medical dosage rules can never bypass veterinary approval (safetyLocked = true).",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.error
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                listOf(
                                    "low_stock_qty" to if (bn) "কম স্টক" else "Low Stock",
                                    "overdue_reminders" to if (bn) "মেয়াদোত্তীর্ণ" else "Overdue",
                                    "active_animals_above" to if (bn) "পশু সংখ্যা" else "Head Count"
                                ).forEach { (key, lbl) ->
                                    FilterChip(
                                        selected = ruleMetric == key,
                                        onClick = { ruleMetric = key },
                                        label = { Text(lbl, maxLines = 1) }
                                    )
                                }
                            }
                            OutlinedTextField(
                                value = ruleName,
                                onValueChange = { ruleName = it },
                                label = { Text(if (bn) "রুলের নাম" else "Rule Name") },
                                modifier = Modifier.fillMaxWidth()
                            )
                            OutlinedTextField(
                                value = ruleThreshold,
                                onValueChange = { ruleThreshold = it },
                                label = { Text(if (bn) "সীমা (Threshold)" else "Threshold") },
                                modifier = Modifier.fillMaxWidth()
                            )
                            Button(
                                onClick = {
                                    val thr = ruleThreshold.toDoubleOrNull() ?: 1.0
                                    val label = ruleName.trim().ifBlank { ruleMetric }
                                    onSaveCustomRule(
                                        CustomAutomationRule(
                                            farmId = farmId,
                                            name = label,
                                            metric = ruleMetric,
                                            threshold = thr,
                                            alertBn = label,
                                            alertEn = label,
                                            safetyLocked = true
                                        )
                                    )
                                    ruleName = ""
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(if (bn) "+ কাস্টম রুল সংরক্ষণ (Room)" else "+ Save Custom Rule (Room)")
                            }
                        }

                        evalResults.forEach { res ->
                            Card(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(14.dp),
                                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
                            ) {
                                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Text(res.rule.name, fontWeight = FontWeight.Bold)
                                    Text(if (bn) res.summaryBn else res.summaryEn, color = if (res.triggered) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary)
                                    OutlinedButton(onClick = { onDeleteCustomRule(res.rule.id) }) {
                                        Text(if (bn) "মুছে ফেলুন" else "Delete")
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SectionCard(
    title: String,
    content: @Composable () -> Unit
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
            content()
        }
    }
}
