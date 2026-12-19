package com.goatfarm.manager

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

@Composable
fun FarmOperationsHubScreen(
    state: AndroidFarmUiState,
    viewModel: FarmViewModel,
    initialSubTab: Int = 0,
    initialProductionType: String = "milk",
    initialFinanceKind: String = "expense",
    navPulse: Int = 0,
    onOpenAnimalProfile: (String) -> Unit,
    onScanBarcode: () -> Unit = {}
) {
    val bn = state.language == AppLanguage.BN
    val farmId = state.activeFarmId
    val farmAnimals = remember(state.animals, farmId) {
        state.animals.filter { it.farmId == farmId && !it.archived && it.status != "sold" && it.status != "deceased" }
    }
    var activeSubTab by remember(initialSubTab, navPulse) {
        mutableIntStateOf(initialSubTab.coerceIn(0, FarmHubTab.entries.lastIndex))
    }
    val tabRowState = rememberLazyListState()
    LaunchedEffect(activeSubTab) {
        tabRowState.animateScrollToItem(activeSubTab)
    }
    val tab = FarmHubTab.entries[activeSubTab]

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .imePadding(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text(
                text = if (bn) "খামার পরিচালনা হাব" else "Farm Operations Hub",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold
            )
            Spacer(Modifier.height(8.dp))
            LazyRow(state = tabRowState, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(FarmHubTab.entries.indices.toList()) { idx ->
                    val t = FarmHubTab.entries[idx]
                    FilterChip(
                        selected = activeSubTab == idx,
                        onClick = { activeSubTab = idx },
                        label = { Text(if (bn) t.bn else t.en, maxLines = 1) }
                    )
                }
            }
        }

        when (tab) {
            FarmHubTab.FINANCE -> {
                val (totalIn, totalOut) = FarmCalculators.calcFarmFinanceDeduplicated(state.animals, state.finance, farmId)
                val activeAnimals = state.animals.filter { it.farmId == farmId && !it.archived && it.status != "sold" && it.status != "deceased" }
                val estAssetVal = activeAnimals.sumOf { maxOf(it.estimatedMarketValue, it.purchasePrice) }
                item {
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(if (bn) "প্রকৃত নগদ হিসাব বনাম আনুমানিক সম্পদ" else "Cash Flow vs Estimated Asset", fontWeight = FontWeight.Bold)
                            Text("${if (bn) "প্রকৃত নগদ আয়:" else "Cash Income:"} ${FarmCalculators.formatBDTLocalized(totalIn, bn)}", color = Color(0xFF16A34A))
                            Text("${if (bn) "প্রকৃত ব্যয়:" else "Expenses:"} ${FarmCalculators.formatBDTLocalized(totalOut, bn)}", color = Color(0xFFDC2626))
                            Text("${if (bn) "নগদ ব্যালেন্স:" else "Cash Balance:"} ${FarmCalculators.formatBDTLocalized(totalIn - totalOut, bn)}", fontWeight = FontWeight.Bold)
                            Text("${if (bn) "আনুমানিক পশুর বাজারমূল্য (Estimate):" else "Est. Animal Valuation:"} ${FarmCalculators.formatBDTLocalized(estAssetVal, bn)}", color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
                item {
                    var kind by remember(initialFinanceKind, navPulse) {
                        mutableStateOf(if (initialFinanceKind == "income") "income" else "expense")
                    }
                    var category by remember(initialFinanceKind, navPulse) {
                        mutableStateOf(if (initialFinanceKind == "income") "বিক্রি আয়" else "খাদ্য খরচ")
                    }
                    var amount by remember { mutableStateOf("") }
                    var note by remember { mutableStateOf("") }
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(if (bn) "+ নতুন লেনদেন যোগ" else "+ Add Finance Record", fontWeight = FontWeight.Bold)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                FilterChip(selected = kind == "income", onClick = { kind = "income"; category = "বিক্রি আয়" }, label = { Text(if (bn) "আয়" else "Income") })
                                FilterChip(selected = kind == "expense", onClick = { kind = "expense"; category = "খাদ্য খরচ" }, label = { Text(if (bn) "ব্যয়" else "Expense") })
                            }
                            OutlinedTextField(value = category, onValueChange = { category = it }, label = { Text(if (bn) "খাত" else "Category") }, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = amount, onValueChange = { amount = it }, label = { Text(if (bn) "টাকা (৳)" else "Amount (৳)") }, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = note, onValueChange = { note = it }, label = { Text(if (bn) "বিবরণ" else "Description") }, modifier = Modifier.fillMaxWidth())
                            Button(
                                onClick = {
                                    val amt = amount.toDoubleOrNull() ?: 0.0
                                    if (amt > 0.0) {
                                        viewModel.addFinanceTx(kind, category.trim(), amt, note.trim())
                                        amount = ""; note = ""
                                    }
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) { Text(if (bn) "হিসাব সংরক্ষণ" else "Save Transaction") }
                        }
                    }
                }
                items(state.finance.filter { it.farmId == farmId }, key = { it.id }) { tx ->
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Row(modifier = Modifier.fillMaxWidth().padding(12.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                Text("[${tx.kind}] ${tx.category} — ${FarmCalculators.formatBDTLocalized(tx.amount, bn)}", fontWeight = FontWeight.Bold)
                                Text("${tx.description} (${SmartReminderEngine.formatDisplayDate(tx.date)})", style = MaterialTheme.typography.bodySmall)
                            }
                            TextButton(onClick = { viewModel.requestDeleteFinanceTx(tx.id) }) {
                                Text(if (bn) "মুছুন" else "Del", color = MaterialTheme.colorScheme.error, maxLines = 1, softWrap = false)
                            }
                        }
                    }
                }
            }

            FarmHubTab.QUARANTINE -> {
                val farmQ = state.quarantineRecords.filter { it.farmId == farmId }
                val today = state.currentInboxDateIso
                item {
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(if (bn) "৩০ দিনের কোয়ারেন্টাইন ট্র্যাকার" else "30-Day New Animal Quarantine", fontWeight = FontWeight.Bold)
                            Text(
                                text = if (bn) "নতুন ক্রয়কৃত পশু ভেটেরিনারি ছাড়পত্র না পাওয়া পর্যন্ত আলাদা পর্যবেক্ষণে থাকবে এবং স্বয়ংক্রিয়ভাবে কোনো টিকা পুনরায় প্রয়োগ করা হবে না।"
                                else "Newly purchased animals remain quarantined until explicit veterinary clearance; vaccines are never repeated automatically.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
                if (farmQ.isEmpty()) {
                    item {
                        Text(if (bn) "বর্তমানে কোনো পশু কোয়ারেন্টাইনে নেই। নতুন কেনা পশু যোগ করলে স্বয়ংক্রিয়ভাবে ৩০ দিনের কোয়ারেন্টাইন শুরু হবে।" else "No animals in quarantine.")
                    }
                } else {
                    items(farmQ, key = { it.id }) { q ->
                        val remDays = SmartReminderEngine.daysBetween(today, q.targetEndDate) ?: 0L
                        var vetName by remember(q.id) { mutableStateOf("") }
                        var examNotes by remember(q.id) { mutableStateOf("") }
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            border = BorderStroke(1.dp, if (q.status != "CLEARED") Color(0xFFFCD34D) else MaterialTheme.colorScheme.outline)
                        ) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                    TextButton(onClick = { onOpenAnimalProfile(q.animalId) }, contentPadding = PaddingValues(0.dp), modifier = Modifier.weight(1f)) {
                                        Text("${q.animalId} →", fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    }
                                    Text(
                                        text = if (q.status == "CLEARED") (if (bn) "ছাড়পত্র সম্পন্ন ✓" else "Cleared ✓")
                                        else if (remDays > 0) (if (bn) "$remDays দিন বাকি" else "${remDays}d left")
                                        else (if (bn) "পর্যবেক্ষণ পূর্ণ — ভেট পরীক্ষা প্রয়োজন" else "Period complete — Vet exam needed"),
                                        color = if (q.status == "CLEARED") Color(0xFF16A34A) else Color(0xFFB45309),
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                        softWrap = false
                                    )
                                }
                                Text("${if (bn) "আগমনের তারিখ:" else "Arrival:"} ${SmartReminderEngine.formatDisplayDate(q.arrivalDate)} → ${SmartReminderEngine.formatDisplayDate(q.targetEndDate)}", style = MaterialTheme.typography.bodySmall)
                                Text(q.generatedPlanSummary, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                if (q.status != "CLEARED") {
                                    OutlinedTextField(value = vetName, onValueChange = { vetName = it }, label = { Text(if (bn) "ভেটেরিনারি চিকিৎসকের নাম" else "Veterinarian Name") }, modifier = Modifier.fillMaxWidth())
                                    OutlinedTextField(value = examNotes, onValueChange = { examNotes = it }, label = { Text(if (bn) "স্বাস্থ্য পরীক্ষার মন্তব্য" else "Vet Exam Notes") }, modifier = Modifier.fillMaxWidth())
                                    Button(
                                        onClick = { viewModel.clearQuarantineAnimal(q.id, vetName.trim(), examNotes.trim()) },
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Text(if (bn) "ভেটেরিনারি ছাড়পত্র ও মূল পালে স্থানান্তর" else "Vet Clearance & Move to Herd")
                                    }
                                } else if (q.vetClearedBy.isNotBlank()) {
                                    Text("${if (bn) "অনুমোদনকারী:" else "Cleared by:"} ${q.vetClearedBy} (${SmartReminderEngine.formatDisplayDate(q.clearedDate)})", style = MaterialTheme.typography.labelSmall)
                                }
                            }
                        }
                    }
                }
            }

            FarmHubTab.HEALTH -> {
                item {
                    var animalId by remember { mutableStateOf(farmAnimals.firstOrNull()?.id ?: "") }
                    var recordType by remember { mutableStateOf("treatment") }
                    var title by remember { mutableStateOf("") }
                    var symptoms by remember { mutableStateOf("") }
                    var medicine by remember { mutableStateOf("") }
                    var dose by remember { mutableStateOf("") }
                    var vet by remember { mutableStateOf("") }
                    var cost by remember { mutableStateOf("") }
                    FarmCard(modifier = Modifier.fillMaxWidth()) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(if (bn) "+ স্বাস্থ্য ও চিকিৎসা রেকর্ড" else "+ Add Health & Vet Record", fontWeight = FontWeight.Bold)
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                items(listOf("treatment" to "চিকিৎসা", "checkup" to "চেকআপ", "deworming" to "কৃমিনাশক")) { (k, lbl) ->
                                    FilterChip(selected = recordType == k, onClick = { recordType = k }, label = { Text(if (bn) lbl else k) })
                                }
                            }
                            OutlinedTextField(value = animalId, onValueChange = { animalId = it }, label = { Text(if (bn) "পশু ID" else "Animal ID") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text(if (bn) "রোগ বা শিরোনাম" else "Disease / Title") }, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = symptoms, onValueChange = { symptoms = it }, label = { Text(if (bn) "লক্ষণ" else "Symptoms") }, modifier = Modifier.fillMaxWidth())
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(value = medicine, onValueChange = { medicine = it }, label = { Text(if (bn) "ওষুধ" else "Medicine") }, modifier = Modifier.weight(1f))
                                OutlinedTextField(value = dose, onValueChange = { dose = it }, label = { Text(if (bn) "ডোজ" else "Dose") }, modifier = Modifier.weight(1f))
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(value = vet, onValueChange = { vet = it }, label = { Text(if (bn) "ভেট নাম" else "Vet Name") }, modifier = Modifier.weight(1f))
                                OutlinedTextField(value = cost, onValueChange = { cost = it }, label = { Text(if (bn) "খরচ (৳)" else "Cost (৳)") }, modifier = Modifier.weight(1f))
                            }
                            Button(
                                onClick = {
                                    if (animalId.isNotBlank() && title.isNotBlank()) {
                                        viewModel.addAnimalHealth(animalId.trim(), title.trim(), symptoms.trim(), medicine.trim(), dose.trim(), vet.trim(), cost.toDoubleOrNull() ?: 0.0, recordType, null)
                                        title = ""; symptoms = ""; medicine = ""; dose = ""; cost = ""
                                    }
                                },
                                enabled = animalId.isNotBlank() && title.isNotBlank(),
                                modifier = Modifier.fillMaxWidth()
                            ) { Text(if (bn) "স্বাস্থ্য রেকর্ড সেভ" else "Save Health Record") }
                        }
                    }
                }
                val healthList = state.health.filter { it.farmId == farmId }
                if (healthList.isEmpty()) {
                    item { Text(if (bn) "কোনো স্বাস্থ্য রেকর্ড নেই।" else "No health records yet.", color = MaterialTheme.colorScheme.onSurfaceVariant) }
                } else {
                    items(healthList, key = { it.id }) { h ->
                        FarmCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(12.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                    Text("${h.animalId} · ${h.diseaseName}", fontWeight = FontWeight.Bold)
                                    Text("${h.medicineName} ${h.dose} · ${SmartReminderEngine.formatDisplayDate(h.startDate)}".trim(), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Text(FarmCalculators.formatBDTLocalized(h.cost, bn), fontWeight = FontWeight.Bold, color = FarmPalette.Error)
                            }
                        }
                    }
                }
            }

            FarmHubTab.BREEDING -> {
                item {
                    var damId by remember { mutableStateOf(farmAnimals.firstOrNull { it.gender.equals("female", true) }?.id ?: farmAnimals.firstOrNull()?.id ?: "") }
                    var sireId by remember { mutableStateOf(farmAnimals.firstOrNull { it.gender.equals("male", true) }?.id ?: "") }
                    var date by remember { mutableStateOf(state.currentInboxDateIso) }
                    var pregnant by remember { mutableStateOf(true) }
                    var notes by remember { mutableStateOf("") }
                    val risk = remember(damId, sireId, farmAnimals) {
                        FarmCalculators.detectInbreedingRisk(damId.trim(), sireId.trim(), farmAnimals)
                    }
                    FarmCard(modifier = Modifier.fillMaxWidth()) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(if (bn) "+ প্রজনন ও গর্ভধারণ রেকর্ড" else "+ Add Breeding Record", fontWeight = FontWeight.Bold)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(value = damId, onValueChange = { damId = it }, label = { Text(if (bn) "মা পশু ID (Dam)" else "Dam ID") }, singleLine = true, modifier = Modifier.weight(1f))
                                OutlinedTextField(value = sireId, onValueChange = { sireId = it }, label = { Text(if (bn) "বাবা পশু ID (Sire)" else "Sire ID") }, singleLine = true, modifier = Modifier.weight(1f))
                            }
                            if (risk != null) {
                                Text(risk, color = FarmPalette.Error, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold)
                            }
                            OutlinedTextField(value = date, onValueChange = { date = it }, label = { Text(if (bn) "প্রজননের তারিখ (YYYY-MM-DD)" else "Breeding Date") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                                Text(if (bn) "গর্ভবতী নিশ্চিত" else "Confirmed Pregnant")
                                Switch(checked = pregnant, onCheckedChange = { pregnant = it })
                            }
                            OutlinedTextField(value = notes, onValueChange = { notes = it }, label = { Text(if (bn) "নোট" else "Notes") }, modifier = Modifier.fillMaxWidth())
                            Button(
                                onClick = {
                                    if (damId.isNotBlank()) {
                                        viewModel.addAnimalBreeding(damId.trim(), sireId.trim(), date.trim(), pregnant, notes.trim())
                                        notes = ""
                                    }
                                },
                                enabled = damId.isNotBlank(),
                                modifier = Modifier.fillMaxWidth()
                            ) { Text(if (bn) "প্রজনন রেকর্ড সেভ" else "Save Breeding Record") }
                        }
                    }
                }
                val breedList = state.breeding.filter { it.farmId == farmId }
                if (breedList.isEmpty()) {
                    item { Text(if (bn) "কোনো প্রজনন রেকর্ড নেই।" else "No breeding records yet.", color = MaterialTheme.colorScheme.onSurfaceVariant) }
                } else {
                    items(breedList, key = { it.id }) { b ->
                        FarmCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(12.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                    Text("${b.damId} × ${b.sireId.ifBlank { "-" }}", fontWeight = FontWeight.Bold)
                                    Text("${if (bn) "সম্ভাব্য প্রসব:" else "Due:"} ${SmartReminderEngine.formatDisplayDate(b.expectedDeliveryDate.ifBlank { b.breedingDate })}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Text(
                                    text = if (b.isPregnant) (if (bn) "গর্ভবতী" else "Pregnant") else b.outcome.ifBlank { "-" },
                                    color = if (b.isPregnant) FarmPalette.WarningDeep else MaterialTheme.colorScheme.primary,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }

            FarmHubTab.GROWTH -> {
                item {
                    var animalId by remember { mutableStateOf(farmAnimals.firstOrNull()?.id ?: "") }
                    var weightKg by remember { mutableStateOf("") }
                    var note by remember { mutableStateOf("") }
                    FarmCard(modifier = Modifier.fillMaxWidth()) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(if (bn) "+ ওজন ও বৃদ্ধি রেকর্ড" else "+ Log Animal Weight", fontWeight = FontWeight.Bold)
                            OutlinedTextField(value = animalId, onValueChange = { animalId = it }, label = { Text(if (bn) "পশু ID" else "Animal ID") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = weightKg, onValueChange = { weightKg = it }, label = { Text(if (bn) "ওজন (কেজি)" else "Weight (kg)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = note, onValueChange = { note = it }, label = { Text(if (bn) "মন্তব্য" else "Note") }, modifier = Modifier.fillMaxWidth())
                            Button(
                                onClick = {
                                    val w = weightKg.toDoubleOrNull() ?: 0.0
                                    if (animalId.isNotBlank() && w > 0.0) {
                                        viewModel.addAnimalWeight(animalId.trim(), w, note.trim())
                                        weightKg = ""; note = ""
                                    }
                                },
                                enabled = animalId.isNotBlank() && (weightKg.toDoubleOrNull() ?: 0.0) > 0.0,
                                modifier = Modifier.fillMaxWidth()
                            ) { Text(if (bn) "ওজন সংরক্ষণ" else "Save Weight") }
                        }
                    }
                }
                val weightList = state.weights.filter { it.farmId == farmId }
                if (weightList.isEmpty()) {
                    item { Text(if (bn) "কোনো ওজন রেকর্ড নেই।" else "No weight records yet.", color = MaterialTheme.colorScheme.onSurfaceVariant) }
                } else {
                    items(weightList, key = { it.id }) { w ->
                        FarmCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(12.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                    Text(w.animalId, fontWeight = FontWeight.Bold)
                                    val sub = listOf(SmartReminderEngine.formatDisplayDate(w.date), w.note).filter { it.isNotBlank() }.joinToString(" · ")
                                    Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Text("${w.weightKg} kg", fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                            }
                        }
                    }
                }
            }

            FarmHubTab.INVENTORY -> {
                item {
                    var cat by remember { mutableStateOf("Feed") }
                    var name by remember { mutableStateOf("") }
                    var barcode by remember(state.scannedInventoryBarcode) { mutableStateOf(state.scannedInventoryBarcode) }
                    var qty by remember { mutableStateOf("") }
                    var unit by remember { mutableStateOf("kg") }
                    var minAlert by remember { mutableStateOf("10") }
                    var expiry by remember { mutableStateOf("") }
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = if (bn) "+ খাদ্য / ওষুধ / ভ্যাকসিন স্টক যোগ" else "+ Add Inventory Stock",
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.weight(1f).padding(end = 8.dp)
                                )
                                OutlinedButton(
                                    onClick = onScanBarcode,
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                                ) {
                                    Icon(FarmIcons.QrCodeScanner, contentDescription = null, modifier = Modifier.padding(end = 4.dp))
                                    Text(if (bn) "স্ক্যান" else "Scan", maxLines = 1, softWrap = false)
                                }
                            }
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                items(listOf("Feed", "Medicine", "Vaccine", "Fertilizer", "Equipment")) { c ->
                                    FilterChip(selected = cat == c, onClick = { cat = c }, label = { Text(c) })
                                }
                            }
                            OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text(if (bn) "উপকরণের নাম" else "Item Name") }, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(
                                value = barcode,
                                onValueChange = { barcode = it },
                                label = { Text(if (bn) "বারকোড / ব্যাচ কোড (ঐচ্ছিক)" else "Barcode / Batch (Optional)") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(value = qty, onValueChange = { qty = it }, label = { Text(if (bn) "পরিমাণ" else "Qty") }, modifier = Modifier.weight(1f))
                                OutlinedTextField(value = unit, onValueChange = { unit = it }, label = { Text(if (bn) "একক" else "Unit") }, modifier = Modifier.weight(1f))
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(value = minAlert, onValueChange = { minAlert = it }, label = { Text(if (bn) "সতর্কতা সীমা" else "Min Alert") }, modifier = Modifier.weight(1f))
                                OutlinedTextField(value = expiry, onValueChange = { expiry = it }, label = { Text(if (bn) "মেয়াদ (YYYY-MM-DD)" else "Expiry") }, modifier = Modifier.weight(1f))
                            }
                            Button(
                                onClick = {
                                    viewModel.addInventoryItem(cat, name, qty.toDoubleOrNull() ?: 0.0, unit, minAlert.toDoubleOrNull() ?: 5.0, 0.0, expiry, barcode)
                                    name = ""; qty = ""; barcode = ""
                                },
                                enabled = name.isNotBlank(),
                                modifier = Modifier.fillMaxWidth()
                            ) { Text(if (bn) "স্টক সংরক্ষণ" else "Save Stock") }
                        }
                    }
                }
                items(state.inventory.filter { it.farmId == farmId }, key = { it.id }) { item ->
                    val low = item.quantity <= item.minAlertQty
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, if (low) Color(0xFFFCA5A5) else MaterialTheme.colorScheme.outline)
                    ) {
                        Row(modifier = Modifier.fillMaxWidth().padding(12.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                Text("[${item.category}] ${item.name}", fontWeight = FontWeight.Bold)
                                val expTxt = item.expiryDate.ifBlank { "-" }
                                val barTxt = if (item.barcode.isNotBlank()) " · Barcode: ${item.barcode}" else ""
                                Text("${if (bn) "মেয়াদ:" else "Exp:"} $expTxt$barTxt", style = MaterialTheme.typography.bodySmall)
                            }
                            Text(
                                text = "${item.quantity} ${item.unit}${if (low) " (Low!)" else ""}",
                                color = if (low) Color(0xFFDC2626) else MaterialTheme.colorScheme.primary,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }
                }
            }

            FarmHubTab.PRODUCTION -> {
                item {
                    var animalId by remember { mutableStateOf(farmAnimals.firstOrNull()?.id ?: "") }
                    var type by remember(initialProductionType, navPulse) {
                        mutableStateOf(if (initialProductionType == "eggs") "eggs" else "milk")
                    }
                    var morning by remember { mutableStateOf("") }
                    var evening by remember { mutableStateOf("") }
                    var soldBdt by remember { mutableStateOf("") }
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(if (bn) "+ সকাল/বিকাল দুধ ও উৎপাদন রেকর্ড" else "+ Daily Production Log", fontWeight = FontWeight.Bold)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                FilterChip(selected = type == "milk", onClick = { type = "milk" }, label = { Text(if (bn) "দুধ (লিটার)" else "Milk (L)") })
                                FilterChip(selected = type == "eggs", onClick = { type = "eggs" }, label = { Text(if (bn) "ডিম (পিস)" else "Eggs (pcs)") })
                            }
                            OutlinedTextField(value = animalId, onValueChange = { animalId = it }, label = { Text(if (bn) "পশু ID (ঐচ্ছিক)" else "Animal ID") }, modifier = Modifier.fillMaxWidth())
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(value = morning, onValueChange = { morning = it }, label = { Text(if (bn) "সকাল" else "Morning") }, modifier = Modifier.weight(1f))
                                OutlinedTextField(value = evening, onValueChange = { evening = it }, label = { Text(if (bn) "বিকাল" else "Evening") }, modifier = Modifier.weight(1f))
                            }
                            OutlinedTextField(value = soldBdt, onValueChange = { soldBdt = it }, label = { Text(if (bn) "বিক্রি আয় (৳, ঐচ্ছিক)" else "Sale Income (৳)") }, modifier = Modifier.fillMaxWidth())
                            Button(
                                onClick = {
                                    viewModel.addProductionEntry(
                                        animalId = animalId.trim(),
                                        type = type,
                                        morningQty = morning.toDoubleOrNull() ?: 0.0,
                                        eveningQty = evening.toDoubleOrNull() ?: 0.0,
                                        unit = if (type == "milk") "L" else "pcs",
                                        soldBdt = soldBdt.toDoubleOrNull() ?: 0.0,
                                        notes = ""
                                    )
                                    morning = ""; evening = ""; soldBdt = ""
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) { Text(if (bn) "উৎপাদন সংরক্ষণ" else "Save Production") }
                        }
                    }
                }
                items(state.productionLogs.filter { it.farmId == farmId }, key = { it.id }) { p ->
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Row(modifier = Modifier.fillMaxWidth().padding(12.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                Text("${p.type.uppercase()} · ${p.animalId.ifBlank { "Farm" }}", fontWeight = FontWeight.Bold)
                                Text("${SmartReminderEngine.formatDisplayDate(p.date)} · M:${p.morningQty} E:${p.eveningQty} ${p.unit}", style = MaterialTheme.typography.bodySmall)
                            }
                            if (p.soldAmountBdt > 0) {
                                Text(FarmCalculators.formatBDTLocalized(p.soldAmountBdt, bn), color = Color(0xFF16A34A), fontWeight = FontWeight.Bold, maxLines = 1, softWrap = false)
                            }
                        }
                    }
                }
            }

            FarmHubTab.FEED_FODDER -> {
                item {
                    var animalId by remember { mutableStateOf(farmAnimals.firstOrNull()?.id ?: "") }
                    var feedName by remember { mutableStateOf("") }
                    var qtyKg by remember { mutableStateOf("") }
                    var cost by remember { mutableStateOf("") }
                    FarmCard(modifier = Modifier.fillMaxWidth()) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(if (bn) "+ দৈনিক খাদ্য রেকর্ড যোগ" else "+ Log Daily Feed", fontWeight = FontWeight.Bold)
                            OutlinedTextField(value = animalId, onValueChange = { animalId = it }, label = { Text(if (bn) "পশু ID" else "Animal ID") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = feedName, onValueChange = { feedName = it }, label = { Text(if (bn) "খাদ্যের নাম (যেমন: দানাদার/ঘাস)" else "Feed Name") }, modifier = Modifier.fillMaxWidth())
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(value = qtyKg, onValueChange = { qtyKg = it }, label = { Text(if (bn) "পরিমাণ (কেজি)" else "Qty (kg)") }, singleLine = true, modifier = Modifier.weight(1f))
                                OutlinedTextField(value = cost, onValueChange = { cost = it }, label = { Text(if (bn) "খরচ (৳)" else "Cost (৳)") }, singleLine = true, modifier = Modifier.weight(1f))
                            }
                            Button(
                                onClick = {
                                    val q = qtyKg.toDoubleOrNull() ?: 0.0
                                    if (animalId.isNotBlank() && feedName.isNotBlank() && q > 0.0) {
                                        viewModel.addAnimalFeed(animalId.trim(), feedName.trim(), q, cost.toDoubleOrNull() ?: 0.0)
                                        feedName = ""; qtyKg = ""; cost = ""
                                    }
                                },
                                enabled = animalId.isNotBlank() && feedName.isNotBlank() && (qtyKg.toDoubleOrNull() ?: 0.0) > 0.0,
                                modifier = Modifier.fillMaxWidth()
                            ) { Text(if (bn) "খাদ্য লগ সংরক্ষণ" else "Save Feed Log") }
                        }
                    }
                }
                item {
                    var dailyFodderKg by remember { mutableStateOf("60") }
                    val decNeeded = FarmCalculators.calcFodderLandDecimal(dailyFodderKg.toDoubleOrNull() ?: 0.0)
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(if (bn) "ঘাস চাষ ও ফডার ল্যান্ড হিসাব" else "Fodder Land & Silage Estimator", fontWeight = FontWeight.Bold)
                            OutlinedTextField(value = dailyFodderKg, onValueChange = { dailyFodderKg = it }, label = { Text(if (bn) "দৈনিক সবুজ ঘাস চাহিদা (কেজি)" else "Daily Green Fodder (kg)") }, modifier = Modifier.fillMaxWidth())
                            Text(
                                text = if (bn) "প্রয়োজনীয় আনুমানিক জমি: $decNeeded শতক (৫৫ দিন রোটেশন অনুমান)" else "Estimated Plot Size: $decNeeded decimals (55d rotation estimate)",
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                    }
                }
                items(state.feedLogs.filter { it.farmId == farmId }, key = { it.id }) { fd ->
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Row(modifier = Modifier.fillMaxWidth().padding(12.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text("${fd.animalId} · ${fd.feedName} (${fd.quantityKg} kg)", fontWeight = FontWeight.Medium, modifier = Modifier.weight(1f).padding(end = 8.dp))
                            Text(FarmCalculators.formatBDTLocalized(fd.cost, bn), fontWeight = FontWeight.Bold, maxLines = 1, softWrap = false)
                        }
                    }
                }
            }

            FarmHubTab.TASKS -> {
                item {
                    var taskTitle by remember { mutableStateOf("") }
                    var due by remember { mutableStateOf(state.currentInboxDateIso) }
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(if (bn) "+ খামারের কাজ যোগ করুন" else "+ Add Farm Task", fontWeight = FontWeight.Bold)
                            OutlinedTextField(value = taskTitle, onValueChange = { taskTitle = it }, label = { Text(if (bn) "কাজের বিবরণ" else "Task Title") }, modifier = Modifier.fillMaxWidth())
                            OutlinedTextField(value = due, onValueChange = { due = it }, label = { Text(if (bn) "তারিখ (YYYY-MM-DD)" else "Due Date") }, modifier = Modifier.fillMaxWidth())
                            Button(
                                onClick = {
                                    viewModel.addFarmTask(taskTitle, due, "medium")
                                    taskTitle = ""
                                },
                                enabled = taskTitle.isNotBlank(),
                                modifier = Modifier.fillMaxWidth()
                            ) { Text(if (bn) "কাজ যোগ করুন" else "Save Task") }
                        }
                    }
                }
                items(state.tasks.filter { it.farmId == farmId }, key = { it.id }) { t ->
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Row(modifier = Modifier.fillMaxWidth().padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                            Checkbox(checked = t.done, onCheckedChange = { viewModel.toggleFarmTask(t.id) })
                            Column(modifier = Modifier.weight(1f)) {
                                Text(t.title, fontWeight = FontWeight.SemiBold)
                                Text(SmartReminderEngine.formatDisplayDate(t.dueDate), style = MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ReminderAndVoiceSettingsCard(
    state: AndroidFarmUiState,
    viewModel: FarmViewModel,
    bn: Boolean
) {
    val cfg = state.reminderSettings
    val ctx = LocalContext.current
    var hasNotifPerm by remember(state.toastMessage) {
        mutableStateOf(ReminderNotificationChannels.hasNotificationPermission(ctx))
    }
    val notifPermLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasNotifPerm = granted || ReminderNotificationChannels.hasNotificationPermission(ctx)
        if (hasNotifPerm) {
            viewModel.triggerReminderWorkerNow()
        }
    }
    var leadDaysInput by remember(cfg.leadDays) { mutableStateOf(cfg.leadDays.toString()) }
    var hourInput by remember(cfg.notificationHour) { mutableStateOf(cfg.notificationHour.toString()) }
    var minInput by remember(cfg.notificationMinute) { mutableStateOf(cfg.notificationMinute.toString()) }
    var quarDaysInput by remember(cfg.quarantineDefaultDays) { mutableStateOf(cfg.quarantineDefaultDays.toString()) }

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(if (bn) "স্মার্ট রিমাইন্ডার ও বাংলা ভয়েস" else "Smart Reminder & Voice Settings", fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f).padding(end = 8.dp))
                if (hasNotifPerm || Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
                    Text(
                        text = if (hasNotifPerm) (if (bn) "অনুমতি ✓" else "Perm ✓") else (if (bn) "অনুমতি নেই" else "No Perm!"),
                        color = if (hasNotifPerm) Color(0xFF16A34A) else Color(0xFFD97706),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        softWrap = false
                    )
                } else {
                    TextButton(
                        onClick = { notifPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) },
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp)
                    ) {
                        Text(
                            text = if (bn) "অনুমতি দিন" else "Allow",
                            color = Color(0xFFD97706),
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            softWrap = false
                        )
                    }
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = leadDaysInput,
                    onValueChange = { if (it.all(Char::isDigit)) leadDaysInput = it },
                    label = { Text(if (bn) "আগাম দিন (৩০)" else "Lead Days (30)") },
                    modifier = Modifier.weight(1f)
                )
                OutlinedTextField(
                    value = quarDaysInput,
                    onValueChange = { if (it.all(Char::isDigit)) quarDaysInput = it },
                    label = { Text(if (bn) "কোয়ারেন্টাইন (৩০)" else "Quarantine (30)") },
                    modifier = Modifier.weight(1f)
                )
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = hourInput,
                    onValueChange = { if (it.all(Char::isDigit)) hourInput = it },
                    label = { Text(if (bn) "ঘন্টা (১২)" else "Hour (12)") },
                    modifier = Modifier.weight(1f)
                )
                OutlinedTextField(
                    value = minInput,
                    onValueChange = { if (it.all(Char::isDigit)) minInput = it },
                    label = { Text(if (bn) "মিনিট (০০)" else "Min (00)") },
                    modifier = Modifier.weight(1f)
                )
            }

            Text(
                text = if (bn) "নোটিফিকেশন পুনরাবৃত্তি (${cfg.leadDays} দিন আগে থেকে)" else "Reminder Frequency (from ${cfg.leadDays}d prior)",
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.SemiBold
            )
            val freqOptions = listOf(
                Triple("DAILY", "প্রতিদিন", "Every Day"),
                Triple("EVERY_2_DAYS", "প্রতি ২ দিন", "Every 2 Days"),
                Triple("MILESTONES", "নির্ধারিত দিন", "Milestones")
            )
            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                items(freqOptions) { (key, labelBn, labelEn) ->
                    val selected = cfg.repeatFrequency.equals(key, ignoreCase = true) ||
                        (key == "DAILY" && cfg.repeatFrequency.isBlank())
                    FilterChip(
                        selected = selected,
                        onClick = { viewModel.updateReminderSettings(cfg.copy(repeatFrequency = key)) },
                        label = { Text(if (bn) labelBn else labelEn, maxLines = 1) }
                    )
                }
            }
            Text(
                text = if (bn) {
                    when (cfg.repeatFrequency.uppercase()) {
                        "MILESTONES", "MILESTONE" -> "টিকার ${cfg.leadDays}, ১৪, ৭, ৩ ও ১ দিন আগে এবং নির্ধারিত দিনে রিমাইন্ডার আসবে।"
                        "EVERY_2_DAYS" -> "${cfg.leadDays} দিন আগে থেকে প্রতি ২ দিন পরপর এবং শেষ ৩ দিন প্রতিদিন রিমাইন্ডার আসবে।"
                        else -> "টিকার ${cfg.leadDays} দিন আগে থেকে প্রতিদিন ১ বার এবং সম্পন্ন না হওয়া পর্যন্ত মেয়াদোত্তীর্ণ হলেও প্রতিদিন রিমাইন্ডার আসবে।"
                    }
                } else {
                    when (cfg.repeatFrequency.uppercase()) {
                        "MILESTONES", "MILESTONE" -> "Notifies at ${cfg.leadDays}, 14, 7, 3, 1 days before and on the due date."
                        "EVERY_2_DAYS" -> "Notifies every 2 days from ${cfg.leadDays}d prior, and daily in the final 3 days."
                        else -> "Notifies once every day starting ${cfg.leadDays} days before, and daily while overdue until completed."
                    }
                },
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(if (bn) "বাংলা ভয়েস রিমাইন্ডার" else "Bangla Voice Reminder", modifier = Modifier.weight(1f).padding(end = 8.dp))
                Switch(
                    checked = cfg.voiceReminderEnabled,
                    onCheckedChange = { viewModel.updateReminderSettings(cfg.copy(voiceReminderEnabled = it)) }
                )
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(if (bn) "একই টিকা/কাজ গ্রুপ করে নোটিফিকেশন" else "Group Identical Reminders", modifier = Modifier.weight(1f).padding(end = 8.dp))
                Switch(
                    checked = cfg.groupIdenticalReminders,
                    onCheckedChange = { viewModel.updateReminderSettings(cfg.copy(groupIdenticalReminders = it)) }
                )
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(if (bn) "অফলাইন রিমাইন্ডার সক্রিয়" else "Offline Reminders Enabled", modifier = Modifier.weight(1f).padding(end = 8.dp))
                Switch(
                    checked = cfg.offlineRemindersEnabled,
                    onCheckedChange = { viewModel.updateReminderSettings(cfg.copy(offlineRemindersEnabled = it)) }
                )
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(if (bn) "ডুপ্লিকেট নোটিফিকেশন বন্ধ রাখুন" else "Prevent Duplicate Notifications", modifier = Modifier.weight(1f).padding(end = 8.dp))
                Switch(
                    checked = !cfg.duplicateNotificationsEnabled,
                    onCheckedChange = { prevent -> viewModel.updateReminderSettings(cfg.copy(duplicateNotificationsEnabled = !prevent)) }
                )
            }

            Text(if (bn) "ক্যাটাগরি চালু/বন্ধ" else "Enabled Categories", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                items(ReminderCategory.entries) { cat ->
                    val enabled = cat.name in cfg.enabledCategories
                    FilterChip(
                        selected = enabled,
                        onClick = {
                            val nextCats = if (enabled) cfg.enabledCategories - cat.name else cfg.enabledCategories + cat.name
                            viewModel.updateReminderSettings(cfg.copy(enabledCategories = nextCats))
                        },
                        label = { Text(if (bn) cat.bn else cat.en, maxLines = 1) }
                    )
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                Button(
                    onClick = {
                        viewModel.updateReminderSettings(
                            cfg.copy(
                                leadDays = (leadDaysInput.toIntOrNull() ?: 30).coerceIn(1, 90),
                                notificationHour = (hourInput.toIntOrNull() ?: 12).coerceIn(0, 23),
                                notificationMinute = (minInput.toIntOrNull() ?: 0).coerceIn(0, 59),
                                quarantineDefaultDays = (quarDaysInput.toIntOrNull() ?: 30).coerceIn(7, 90)
                            )
                        )
                    },
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text(if (bn) "সেটিংস সেভ" else "Save Prefs", maxLines = 1)
                }
                OutlinedButton(
                    onClick = { viewModel.testBanglaVoice() },
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text(if (bn) "ভয়েস টেস্ট" else "Test Voice", maxLines = 1)
                }
            }
        }
    }
}

@Composable
fun GrowthSimulatorAndSpeciesCard(
    state: AndroidFarmUiState,
    viewModel: FarmViewModel,
    bn: Boolean
) {
    var addCountStr by remember { mutableStateOf("5") }
    var simSpeciesId by remember { mutableStateOf("goat") }
    val addCount = (addCountStr.toIntOrNull() ?: 0).coerceIn(0, 1000)
    val spDef = state.speciesCatalog.firstOrNull { it.id == simSpeciesId } ?: state.speciesCatalog.first()
    val estSpaceSqFt = addCount * spDef.sqFtPerAnimal
    val estDailyFeedKg = addCount * spDef.dailyFeedKgPerAnimal
    val estMonthlyCost = addCount * (if (spDef.category == SpeciesCategory.POULTRY) 250.0 else 1800.0)

    var newSpBn by remember { mutableStateOf("") }
    var newSpEn by remember { mutableStateOf("") }
    var newSpPoultry by remember { mutableStateOf(false) }
    var newBreeds by remember { mutableStateOf("দেশি, সঙ্কর") }

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(if (bn) "খামার সম্প্রসারণ সিমুলেটর (Estimate)" else "Farm Growth Simulator (Estimates)", fontWeight = FontWeight.Bold)
            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                items(state.speciesCatalog.take(8), key = { it.id }) { sp ->
                    FilterChip(selected = simSpeciesId == sp.id, onClick = { simSpeciesId = sp.id }, label = { Text(if (bn) sp.nameBn else sp.nameEn) })
                }
            }
            OutlinedTextField(
                value = addCountStr,
                onValueChange = { if (it.all(Char::isDigit)) addCountStr = it },
                label = { Text(if (bn) "কতটি নতুন পশু-পাখি যোগ করবেন?" else "Additional Animals") },
                modifier = Modifier.fillMaxWidth()
            )
            Text(
                text = if (bn) "আনুমানিক জায়গা: $estSpaceSqFt বর্গফুট | দৈনিক খাদ্য: ${String.format("%.2f", estDailyFeedKg)} কেজি | আনুমানিক মাসিক খরচ: ${FarmCalculators.formatBDTLocalized(estMonthlyCost, true)}"
                else "Est. Space: $estSpaceSqFt sq.ft | Daily Feed: ${String.format("%.2f", estDailyFeedKg)} kg | Est. Monthly Cost: ${FarmCalculators.formatBDT(estMonthlyCost)}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.primary,
                fontWeight = FontWeight.SemiBold
            )

            HorizontalDivider()
            Text(if (bn) "+ কাস্টম প্রজাতি ও জাত যোগ করুন" else "+ Add Custom Species & Breeds", fontWeight = FontWeight.SemiBold)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value = newSpBn, onValueChange = { newSpBn = it }, label = { Text(if (bn) "বাংলা নাম" else "Name (BN)") }, modifier = Modifier.weight(1f))
                OutlinedTextField(value = newSpEn, onValueChange = { newSpEn = it }, label = { Text(if (bn) "ইংরেজি নাম" else "Name (EN)") }, modifier = Modifier.weight(1f))
            }
            OutlinedTextField(value = newBreeds, onValueChange = { newBreeds = it }, label = { Text(if (bn) "জাতসমূহ (কমা দিয়ে)" else "Breeds (comma separated)") }, modifier = Modifier.fillMaxWidth())
            Row(verticalAlignment = Alignment.CenterVertically) {
                Checkbox(checked = newSpPoultry, onCheckedChange = { newSpPoultry = it })
                Text(if (bn) "পোলট্রি/পাখি প্রজাতি" else "Poultry / Bird Species")
            }
            Button(
                onClick = {
                    viewModel.addCustomSpecies(newSpBn, newSpEn, newSpPoultry, if (newSpPoultry) 0.15 else 1.5, newBreeds)
                    newSpBn = ""; newSpEn = ""
                },
                enabled = newSpBn.isNotBlank() || newSpEn.isNotBlank(),
                modifier = Modifier.fillMaxWidth()
            ) { Text(if (bn) "কাস্টম প্রজাতি যোগ করুন" else "Add Custom Species") }
        }
    }
}

@Composable
fun ReportsAndBackupCard(
    state: AndroidFarmUiState,
    viewModel: FarmViewModel,
    bn: Boolean
) {
    val ctx = LocalContext.current
    var reportText by remember { mutableStateOf("") }
    var restoreInput by remember { mutableStateOf("") }

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(if (bn) "রিপোর্ট ও ম্যানুয়াল ব্যাকআপ/রিস্টোর" else "Reports & Local Backup / Restore", fontWeight = FontWeight.Bold)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                OutlinedButton(
                    onClick = {
                        reportText = viewModel.buildVaccinationReportCsv()
                    },
                    modifier = Modifier.weight(1f)
                ) { Text(if (bn) "টিকা CSV রিপোর্ট" else "Vaccine CSV", maxLines = 1) }
                OutlinedButton(
                    onClick = {
                        reportText = viewModel.buildSanitizedExportJson()
                    },
                    modifier = Modifier.weight(1f)
                ) { Text(if (bn) "JSON ব্যাকআপ" else "JSON Backup", maxLines = 1) }
            }
            if (reportText.isNotBlank()) {
                Text(reportText.take(600), style = MaterialTheme.typography.labelSmall)
                TextButton(onClick = {
                    val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                    cm?.setPrimaryClip(ClipData.newPlainText("TusharGreenAgroExport", reportText))
                }) {
                    Text(if (bn) "ক্লিপবোর্ডে কপি করুন" else "Copy Export to Clipboard")
                }
            }
            HorizontalDivider()
            OutlinedTextField(
                value = restoreInput,
                onValueChange = { restoreInput = it },
                label = { Text(if (bn) "ব্যাকআপ JSON পেস্ট করে রিস্টোর করুন" else "Paste Backup JSON to Restore") },
                modifier = Modifier.fillMaxWidth()
            )
            OutlinedButton(
                onClick = { viewModel.restoreFromSanitizedBackupJson(restoreInput) },
                enabled = restoreInput.isNotBlank(),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(if (bn) "ব্যাকআপ থেকে রিস্টোর (PIN)" else "Restore from Backup (PIN)")
            }
        }
    }
}
