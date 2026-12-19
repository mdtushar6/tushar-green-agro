package com.goatfarm.manager

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

private enum class InboxViewFilter(val bn: String, val en: String) {
    TODAY("আজকের", "Today"),
    TOMORROW("আগামীকাল", "Tomorrow"),
    NEXT_7("আগামী ৭ দিন", "Next 7 Days"),
    NEXT_30("আগামী ৩০ দিন", "Next 30 Days"),
    OVERDUE("মেয়াদোত্তীর্ণ", "Overdue"),
    PENDING("অপেক্ষমাণ", "Pending"),
    ALL("সকল", "All"),
    COMPLETED("সম্পন্ন", "Completed"),
    CALENDAR("ক্যালেন্ডার", "Calendar"),
    PLANNER("টিকা পরিকল্পনা", "Vaccine Planner"),
    LOGS("নোটিফিকেশন লগ", "History & Logs")
}

@Composable
fun SmartReminderCenterScreen(
    state: AndroidFarmUiState,
    viewModel: FarmViewModel,
    onOpenAnimalProfile: (String) -> Unit,
    onOpenSettings: () -> Unit
) {
    val bn = state.language == AppLanguage.BN
    val farmId = state.activeFarmId
    val todayIso = state.currentInboxDateIso
    val tomorrowIso = remember(todayIso) { SmartReminderEngine.addDays(todayIso, 1) }
    val next7Iso = remember(todayIso) { SmartReminderEngine.addDays(todayIso, 7) }
    val next30Iso = remember(todayIso) { SmartReminderEngine.addDays(todayIso, 30) }

    val farmAnimals = remember(state.animals, farmId) {
        state.animals.filter { it.farmId == farmId && !it.archived && it.status != "sold" && it.status != "deceased" }
    }
    val farmReminders = remember(state.reminderItems, farmId) {
        state.reminderItems.filter { it.farmId == farmId }
    }
    val summary = remember(farmReminders, farmAnimals, todayIso) {
        SmartReminderEngine.buildDailyInboxSummary(farmReminders, farmAnimals, todayIso)
    }

    val animalNamesById = remember(state.animals, farmId) {
        state.animals.filter { it.farmId == farmId }.associate { it.id to it.name.trim() }
    }

    var selectedFilter by remember { mutableStateOf(InboxViewFilter.TODAY) }
    var userPickedFilter by remember { mutableStateOf(false) }
    var selectedCategory by remember { mutableStateOf<String>("ALL") }
    var searchQuery by remember { mutableStateOf("") }
    var selectedCalendarDate by remember(todayIso) { mutableStateOf(todayIso) }
    var showAddReminderDialog by remember { mutableStateOf(false) }

    LaunchedEffect(summary.pendingTodayCount, summary.overdueCount, summary.next30DaysCount, summary.totalActiveCount) {
        if (!userPickedFilter && selectedFilter == InboxViewFilter.TODAY && (summary.pendingTodayCount + summary.overdueCount) == 0) {
            selectedFilter = when {
                summary.next30DaysCount > 0 -> InboxViewFilter.NEXT_30
                summary.totalActiveCount > 0 -> InboxViewFilter.PENDING
                else -> InboxViewFilter.TODAY
            }
        }
    }

    val allClusters = remember(farmReminders, todayIso, state.reminderSettings.groupIdenticalReminders) {
        SmartReminderEngine.groupReminders(
            farmReminders,
            todayIso,
            state.reminderSettings.groupIdenticalReminders
        )
    }

    val filteredClusters = remember(
        allClusters,
        selectedFilter,
        selectedCategory,
        searchQuery,
        selectedCalendarDate,
        todayIso,
        tomorrowIso,
        next7Iso,
        next30Iso,
        animalNamesById
    ) {
        val q = searchQuery.trim().lowercase()
        allClusters.filter { cl ->
            val catOk = selectedCategory == "ALL" || cl.category.name == selectedCategory
            val qOk = q.isEmpty() ||
                cl.titleBn.lowercase().contains(q) ||
                cl.titleEn.lowercase().contains(q) ||
                cl.items.any {
                    it.animalId.lowercase().contains(q) ||
                        animalNamesById[it.animalId].orEmpty().lowercase().contains(q)
                }
            val viewOk = when (selectedFilter) {
                InboxViewFilter.TODAY -> cl.activeItems.isNotEmpty() && (cl.activeDueDate == todayIso || cl.isOverdue)
                InboxViewFilter.TOMORROW -> cl.activeItems.isNotEmpty() && cl.activeDueDate == tomorrowIso
                InboxViewFilter.NEXT_7 -> cl.activeItems.isNotEmpty() && cl.activeDueDate in todayIso..next7Iso
                InboxViewFilter.NEXT_30 -> cl.activeItems.isNotEmpty() && cl.activeDueDate in todayIso..next30Iso
                InboxViewFilter.OVERDUE -> cl.activeItems.isNotEmpty() && cl.isOverdue
                InboxViewFilter.PENDING -> cl.activeItems.isNotEmpty()
                InboxViewFilter.ALL -> true
                InboxViewFilter.COMPLETED -> cl.completedItems.isNotEmpty()
                InboxViewFilter.CALENDAR -> cl.activeDueDate == selectedCalendarDate
                InboxViewFilter.PLANNER, InboxViewFilter.LOGS -> false
            }
            catOk && qOk && viewOk
        }
    }

    val purchasePlan = remember(farmReminders, todayIso) {
        SmartReminderEngine.buildVaccinePurchasePlan(farmReminders, todayIso, 30)
    }
    val farmLogs = remember(state.notificationLogs, farmId) {
        state.notificationLogs.filter { it.farmId == farmId }
    }

    val selectedCluster = remember(allClusters, state.selectedReminderGroupKey) {
        val key = state.selectedReminderGroupKey ?: return@remember null
        allClusters.firstOrNull { it.groupKey == key }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .imePadding(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Header Card (Apple-inspired Dark Teal & Navy)
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(22.dp),
                colors = CardDefaults.cardColors(containerColor = Color.Transparent)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Brush.linearGradient(listOf(FarmPalette.Primary, FarmPalette.TealHero)))
                        .padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (bn) "স্মার্ট রিমাইন্ডার সেন্টার ও ইনবক্স" else "Smart Reminder Center & Inbox",
                                color = Color.White,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold
                            )
                            val freqLabel = when (state.reminderSettings.repeatFrequency.uppercase()) {
                                "MILESTONES", "MILESTONE" -> if (bn) "নির্ধারিত দিনে" else "Milestones"
                                "EVERY_2_DAYS" -> if (bn) "প্রতি ২ দিন" else "Every 2d"
                                else -> if (bn) "প্রতিদিন" else "Daily"
                            }
                            Text(
                                text = "${SmartReminderEngine.formatDisplayDate(todayIso)} · ${String.format("%02d:%02d", state.reminderSettings.notificationHour, state.reminderSettings.notificationMinute)} · ${if (bn) "${state.reminderSettings.leadDays} দিন আগে থেকে $freqLabel" else "$freqLabel from ${state.reminderSettings.leadDays}d prior"}",
                                color = Color(0xFFA7F3D0),
                                style = MaterialTheme.typography.labelMedium
                            )
                        }
                        Row {
                            IconButton(onClick = { viewModel.triggerReminderWorkerNow() }) {
                                Icon(FarmIcons.Notifications, contentDescription = "Notify Now", tint = Color.White)
                            }
                            IconButton(onClick = onOpenSettings) {
                                Icon(FarmIcons.Settings, contentDescription = "Reminder Settings", tint = Color.White)
                            }
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        InboxMetricChip(
                            label = if (bn) "আজকের" else "Today",
                            count = summary.todayCount,
                            bg = Color.White.copy(alpha = 0.14f),
                            modifier = Modifier.weight(1f)
                        )
                        InboxMetricChip(
                            label = if (bn) "মেয়াদোত্তীর্ণ" else "Overdue",
                            count = summary.overdueCount,
                            bg = if (summary.overdueCount > 0) Color(0xFF991B1B).copy(alpha = 0.7f) else Color.White.copy(alpha = 0.14f),
                            modifier = Modifier.weight(1f)
                        )
                        InboxMetricChip(
                            label = if (bn) "৭ দিনে" else "Next 7d",
                            count = summary.next7DaysCount,
                            bg = Color.White.copy(alpha = 0.14f),
                            modifier = Modifier.weight(1f)
                        )
                        InboxMetricChip(
                            label = if (bn) "সম্পন্ন" else "Done",
                            count = summary.completedAllCount,
                            bg = Color.White.copy(alpha = 0.14f),
                            modifier = Modifier.weight(1f)
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (bn) "আগামীকাল: ${summary.tomorrowCount}টি | ৩০ দিনে: ${summary.next30DaysCount}টি" else "Tomorrow: ${summary.tomorrowCount} | 30d: ${summary.next30DaysCount}",
                            color = Color(0xFFCCFBF1),
                            style = MaterialTheme.typography.labelSmall,
                            modifier = Modifier.weight(1f).padding(end = 8.dp)
                        )
                        if (summary.awaitingVetVerificationCount > 0) {
                            Text(
                                text = if (bn) "ভেট যাচাই বাকি: ${summary.awaitingVetVerificationCount}টি" else "Vet verify: ${summary.awaitingVetVerificationCount}",
                                color = Color(0xFFFDE68A),
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }
                }
            }
        }

        // Action Row: + Custom Reminder + Voice Test
        item {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = { showAddReminderDialog = true },
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary)
                ) {
                    Icon(FarmIcons.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(if (bn) "নতুন রিমাইন্ডার" else "New Reminder", maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                OutlinedButton(
                    onClick = { viewModel.testBanglaVoice() },
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Icon(FarmIcons.VolumeUp, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(if (bn) "বাংলা ভয়েস" else "Test Voice", maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
        }

        // Inbox View Filter Tabs
        item {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(InboxViewFilter.entries) { f ->
                    FilterChip(
                        selected = selectedFilter == f,
                        onClick = {
                            userPickedFilter = true
                            selectedFilter = f
                        },
                        label = {
                            val badge = when (f) {
                                InboxViewFilter.TODAY -> " (${summary.pendingTodayCount + summary.overdueCount})"
                                InboxViewFilter.TOMORROW -> " (${summary.tomorrowCount})"
                                InboxViewFilter.NEXT_7 -> if (summary.next7DaysCount > 0) " (${summary.next7DaysCount})" else ""
                                InboxViewFilter.NEXT_30 -> if (summary.next30DaysCount > 0) " (${summary.next30DaysCount})" else ""
                                InboxViewFilter.OVERDUE -> if (summary.overdueCount > 0) " (${summary.overdueCount})" else ""
                                InboxViewFilter.PENDING -> if (summary.totalActiveCount > 0) " (${summary.totalActiveCount})" else ""
                                InboxViewFilter.COMPLETED -> " (${summary.completedAllCount})"
                                else -> ""
                            }
                            Text((if (bn) f.bn else f.en) + badge, maxLines = 1)
                        }
                    )
                }
            }
        }

        // Category Filter Chips (All 10 Categories)
        item {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                item {
                    FilterChip(
                        selected = selectedCategory == "ALL",
                        onClick = { selectedCategory = "ALL" },
                        label = { Text(if (bn) "সব ক্যাটাগরি" else "All Categories") }
                    )
                }
                items(ReminderCategory.entries) { cat ->
                    FilterChip(
                        selected = selectedCategory == cat.name,
                        onClick = { selectedCategory = cat.name },
                        label = { Text(if (bn) cat.bn else cat.en, maxLines = 1) }
                    )
                }
            }
        }

        // Search Bar
        item {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                leadingIcon = { Icon(FarmIcons.Search, contentDescription = null) },
                label = { Text(if (bn) "টিকা, পশুর নাম বা ID খুঁজুন" else "Search vaccine, animal name or ID") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
        }

        // Calendar Date Picker Strip when CALENDAR filter active
        if (selectedFilter == InboxViewFilter.CALENDAR) {
            item {
                val next14Days = remember(todayIso) {
                    (0..14).map { SmartReminderEngine.addDays(todayIso, it) }.filter { it.isNotBlank() }
                }
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(if (bn) "তারিখ নির্বাচন করুন (DD-MM-YYYY)" else "Select Calendar Date", fontWeight = FontWeight.SemiBold)
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(next14Days) { iso ->
                            val countForDate = farmReminders.count { it.activeDueDate == iso && !SmartReminderEngine.isTerminalStatus(it.status) }
                            FilterChip(
                                selected = selectedCalendarDate == iso,
                                onClick = { selectedCalendarDate = iso },
                                label = { Text("${SmartReminderEngine.formatDisplayDate(iso)}${if (countForDate > 0) " ($countForDate)" else ""}") }
                            )
                        }
                    }
                }
            }
        }

        // Vaccine Purchase Planner Subview
        if (selectedFilter == InboxViewFilter.PLANNER) {
            item {
                Text(
                    text = if (bn) "আগামী ৩০ দিনের টিকা ক্রয় পরিকল্পনা" else "30-Day Vaccine Purchase Plan",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
            }
            if (purchasePlan.isEmpty()) {
                item {
                    EmptyStateCard(if (bn) "আগামী ৩০ দিনে কোনো যাচাইকৃত টিকা প্রয়োজন নেই।" else "No verified vaccine doses due in next 30 days.")
                }
            } else {
                items(purchasePlan, key = { it.vaccineId }) { need ->
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Text(if (bn) need.vaccineNameBn else need.vaccineNameEn, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f).padding(end = 8.dp))
                                Text("${need.dosesNeeded} ${if (bn) "ডোজ" else "doses"}", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold, maxLines = 1, softWrap = false)
                            }
                            Text(
                                text = "${if (bn) "সম্ভাব্য শুরুর তারিখ:" else "Earliest Due:"} ${SmartReminderEngine.formatDisplayDate(need.earliestDueDate)}",
                                style = MaterialTheme.typography.bodySmall
                            )
                            val namedList = need.animalIds.joinToString(", ") { id ->
                                val nm = SmartReminderEngine.displayAnimalName(id, animalNamesById, bn)
                                if (nm != id) "$nm ($id)" else id
                            }
                            Text(
                                text = "${if (bn) "পশুসমূহ:" else "Animals:"} $namedList",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }
        } else if (selectedFilter == InboxViewFilter.LOGS) {
            item {
                Text(
                    text = if (bn) "নোটিফিকেশন ইতিহাস (${farmLogs.size})" else "Notification Delivery History (${farmLogs.size})",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
            }
            if (farmLogs.isEmpty()) {
                item {
                    EmptyStateCard(if (bn) "এখনো কোনো নোটিফিকেশন পাঠানো হয়নি।" else "No notification history recorded yet.")
                }
            } else {
                items(farmLogs, key = { it.id }) { log ->
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(log.title, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                                Text(log.actionTaken, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                            }
                            Text(log.message, style = MaterialTheme.typography.bodySmall)
                            Text(
                                text = "${SmartReminderEngine.formatDisplayDate(log.scheduledDate)} · ${log.deliveredAtIso.take(16)}${if (log.voiceSpoken) " · 🔊" else ""}",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }
        } else {
            // Grouped Reminder List
            if (filteredClusters.isEmpty()) {
                item {
                    EmptyStateCard(
                        if (bn) "এই তালিকায় কোনো রিমাইন্ডার নেই। উপরের '+ নতুন রিমাইন্ডার' বা নতুন পশু যোগ করলে স্বয়ংক্রিয়ভাবে শিডিউল তৈরি হবে।"
                        else "No reminders match this filter."
                    )
                }
            } else {
                items(filteredClusters, key = { it.groupKey }) { cluster ->
                    GroupedReminderCard(
                        cluster = cluster,
                        animalNamesById = animalNamesById,
                        bn = bn,
                        onOpenDetails = { viewModel.selectReminderGroup(cluster.groupKey) },
                        onToggleSingle = { item ->
                            if (item.status == ReminderStatus.COMPLETED.name) {
                                viewModel.uncompleteReminderItem(item.id)
                            } else {
                                viewModel.completeReminderItem(item.id)
                            }
                        },
                        onBulkComplete = { viewModel.completeReminderGroup(cluster.groupKey) },
                        onSnooze = { viewModel.snoozeReminderGroup(cluster.groupKey, 1) }
                    )
                }
            }
        }
    }

    if (selectedCluster != null) {
        GroupedReminderDetailDialog(
            cluster = selectedCluster,
            animalNamesById = animalNamesById,
            bn = bn,
            onDismiss = { viewModel.selectReminderGroup(null) },
            onCompleteSingle = { id -> viewModel.completeReminderItem(id) },
            onUncompleteSingle = { id -> viewModel.uncompleteReminderItem(id) },
            onCompleteAll = { viewModel.completeReminderGroup(selectedCluster.groupKey) },
            onSnooze = { viewModel.snoozeReminderGroup(selectedCluster.groupKey, 1) },
            onReschedule = { newIso -> viewModel.rescheduleReminderGroup(selectedCluster.groupKey, newIso) },
            onCancel = { viewModel.cancelReminderGroup(selectedCluster.groupKey) },
            onOpenAnimal = { animalId ->
                viewModel.selectReminderGroup(null)
                onOpenAnimalProfile(animalId)
            }
        )
    }

    if (showAddReminderDialog) {
        AddCustomReminderDialog(
            bn = bn,
            animals = farmAnimals,
            todayIso = todayIso,
            onDismiss = { showAddReminderDialog = false },
            onSave = { cat, animalId, title, dueIso, notes ->
                viewModel.addCustomReminder(cat, animalId, title, dueIso, "medium", notes)
                showAddReminderDialog = false
            }
        )
    }
}

@Composable
private fun InboxMetricChip(label: String, count: Int, bg: Color, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .background(bg)
            .padding(vertical = 8.dp, horizontal = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text("$count", color = Color.White, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.ExtraBold)
        Text(label, color = Color(0xFFE2E8F0), style = MaterialTheme.typography.labelSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun EmptyStateCard(text: String) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
    ) {
        Text(
            text = text,
            modifier = Modifier.padding(18.dp),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

@Composable
private fun GroupedReminderCard(
    cluster: GroupedReminderCluster,
    animalNamesById: Map<String, String>,
    bn: Boolean,
    onOpenDetails: () -> Unit,
    onToggleSingle: (ReminderItemEntity) -> Unit,
    onBulkComplete: () -> Unit,
    onSnooze: () -> Unit
) {
    val phaseText = SmartReminderEngine.alertPhaseLabel(cluster.daysRemaining, bn)
    val speciesNames = SmartReminderEngine.formatSpeciesAnimalNames(
        cluster.speciesAnimalIds,
        animalNamesById,
        bn = bn,
        includeIds = false
    )
    val reasonText = cluster.items.firstOrNull { it.notes.isNotBlank() }?.notes.orEmpty()
    val statusColor = when {
        cluster.activeItems.isEmpty() -> Color(0xFF16A34A)
        cluster.isOverdue -> Color(0xFFDC2626)
        cluster.daysRemaining <= 1 -> Color(0xFFD97706)
        else -> MaterialTheme.colorScheme.primary
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onOpenDetails),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, if (cluster.isOverdue) FarmPalette.Error.copy(alpha = 0.45f) else MaterialTheme.colorScheme.outline)
    ) {
        Column(modifier = Modifier.padding(15.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Top) {
                Column(modifier = Modifier.weight(1f).padding(end = 8.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = "${if (bn) cluster.category.bn else cluster.category.en} · v${cluster.scheduleVersion}",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.primary,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = if (bn) cluster.titleBn else cluster.titleEn,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold
                    )
                }
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .background(statusColor.copy(alpha = 0.12f))
                        .padding(horizontal = 10.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = if (cluster.activeItems.isEmpty()) (if (bn) "সম্পন্ন ✓" else "Completed") else phaseText,
                        color = statusColor,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        softWrap = false
                    )
                }
            }

            if (speciesNames.isNotBlank()) {
                Text(
                    text = speciesNames,
                    style = MaterialTheme.typography.bodySmall,
                    fontWeight = FontWeight.SemiBold
                )
            }

            if (reasonText.isNotBlank()) {
                Text(
                    text = reasonText,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = "${if (bn) "নির্ধারিত তারিখ:" else "Due:"} ${SmartReminderEngine.formatDisplayDate(cluster.originalDueDate)}",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.weight(1f).padding(end = 8.dp)
                )
                Text(
                    text = if (bn) "বাকি: ${cluster.remainingCount}/${cluster.totalCount}" else "Remaining: ${cluster.remainingCount}/${cluster.totalCount}",
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    softWrap = false
                )
            }

            // Inline per-animal tick checklist (ticked animals stop repeating; unticked repeat tomorrow)
            val orderedChecklist = cluster.activeItems + cluster.completedItems
            val previewRows = orderedChecklist.take(4)
            if (previewRows.isNotEmpty() && !(previewRows.size == 1 && previewRows.first().animalId == "FARM-ALL")) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.35f))
                        .padding(horizontal = 6.dp, vertical = 4.dp),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Text(
                        text = if (bn) "যার টিকা দেওয়া হয়েছে টিক দিন (বাকিগুলো আগামীকাল আবার আসবে):" else "Tick vaccinated animals (unchecked repeat tomorrow):",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                    previewRows.forEach { item ->
                        val isDone = item.status == ReminderStatus.COMPLETED.name
                        val nm = SmartReminderEngine.displayAnimalName(item.animalId, animalNamesById, bn)
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(8.dp))
                                .clickable { onToggleSingle(item) }
                                .padding(end = 6.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Checkbox(
                                checked = isDone,
                                onCheckedChange = { onToggleSingle(item) }
                            )
                            Text(
                                text = if (nm != item.animalId) "$nm (${item.animalId})" else item.animalId,
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = if (isDone) FontWeight.Normal else FontWeight.SemiBold,
                                textDecoration = if (isDone) TextDecoration.LineThrough else TextDecoration.None,
                                color = if (isDone) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f)
                            )
                            if (isDone) {
                                Text(
                                    text = if (bn) "সম্পন্ন" else "Done",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Color(0xFF16A34A),
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                    if (orderedChecklist.size > 4) {
                        TextButton(
                            onClick = onOpenDetails,
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp)
                        ) {
                            Text(
                                text = if (bn) "আরও ${orderedChecklist.size - 4}টি পশু দেখুন ও টিক দিন →" else "View & tick ${orderedChecklist.size - 4} more →",
                                style = MaterialTheme.typography.labelSmall
                            )
                        }
                    }
                }
            }

            if (cluster.requiresVetVerification) {
                Text(
                    text = if (bn) "⚠ ভেটেরিনারি চিকিৎসকের যাচাই প্রয়োজন (স্বয়ংক্রিয় প্রয়োগ নয়)" else "⚠ Requires Veterinary Verification",
                    color = Color(0xFFB45309),
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.SemiBold
                )
            }

            if (cluster.activeItems.isNotEmpty()) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    Button(
                        onClick = onBulkComplete,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary)
                    ) {
                        Text(if (bn) "সব সম্পন্ন" else "Complete All", maxLines = 1)
                    }
                    OutlinedButton(
                        onClick = onSnooze,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text(if (bn) "১ দিন স্নুজ" else "Snooze 1d", maxLines = 1)
                    }
                }
            }
        }
    }
}

@Composable
private fun GroupedReminderDetailDialog(
    cluster: GroupedReminderCluster,
    animalNamesById: Map<String, String>,
    bn: Boolean,
    onDismiss: () -> Unit,
    onCompleteSingle: (String) -> Unit,
    onUncompleteSingle: (String) -> Unit,
    onCompleteAll: () -> Unit,
    onSnooze: () -> Unit,
    onReschedule: (String) -> Unit,
    onCancel: () -> Unit,
    onOpenAnimal: (String) -> Unit
) {
    var newDateIso by remember(cluster.activeDueDate) { mutableStateOf(cluster.activeDueDate) }
    val reasonText = cluster.items.firstOrNull { it.notes.isNotBlank() }?.notes.orEmpty()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Column {
                Text(if (bn) cluster.titleBn else cluster.titleEn, fontWeight = FontWeight.Bold)
                Text(
                    text = "${if (bn) "নির্ধারিত তারিখ:" else "Original Due:"} ${SmartReminderEngine.formatDisplayDate(cluster.originalDueDate)}",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .heightIn(max = 440.dp)
                    .verticalScroll(rememberScrollState())
                    .imePadding(),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (reasonText.isNotBlank()) {
                    Card(
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.45f)),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Text(
                            text = reasonText,
                            style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(10.dp)
                        )
                    }
                }
                Text(
                    text = if (bn) "বাকি থাকা পশুসমূহ (${cluster.activeItems.size}) — টিক না দিলে আগামীকাল আবার নোটিফিকেশন আসবে:" else "Remaining Animals (${cluster.activeItems.size}) — unchecked repeat tomorrow:",
                    fontWeight = FontWeight.SemiBold,
                    style = MaterialTheme.typography.bodySmall
                )
                cluster.activeItems.forEach { item ->
                    val nm = SmartReminderEngine.displayAnimalName(item.animalId, animalNamesById, bn)
                    Card(
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f)),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onCompleteSingle(item.id) }
                                .padding(horizontal = 6.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Checkbox(
                                checked = false,
                                onCheckedChange = { if (it) onCompleteSingle(item.id) }
                            )
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .padding(end = 6.dp)
                                    .clickable { if (item.animalId.startsWith("TAF-")) onOpenAnimal(item.animalId) }
                            ) {
                                Text(nm, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                                Text(
                                    text = "${if (nm != item.animalId) "${item.animalId} · " else ""}${item.speciesId} · ${item.status}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            TextButton(
                                onClick = { onCompleteSingle(item.id) },
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp)
                            ) {
                                Text(if (bn) "সম্পন্ন" else "Done", style = MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                }

                if (cluster.completedItems.isNotEmpty()) {
                    HorizontalDivider()
                    Text(
                        text = if (bn) "সম্পন্ন পশু (${cluster.completedItems.size})" else "Completed (${cluster.completedItems.size})",
                        fontWeight = FontWeight.SemiBold,
                        style = MaterialTheme.typography.bodySmall,
                        color = Color(0xFF16A34A)
                    )
                    cluster.completedItems.forEach { done ->
                        val nm = SmartReminderEngine.displayAnimalName(done.animalId, animalNamesById, bn)
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onUncompleteSingle(done.id) },
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Checkbox(
                                checked = true,
                                onCheckedChange = { checked -> if (!checked) onUncompleteSingle(done.id) }
                            )
                            Text(
                                text = "$nm${if (nm != done.animalId) " (${done.animalId})" else ""} · ${SmartReminderEngine.formatDisplayDate(done.completedAt.take(10))}",
                                style = MaterialTheme.typography.bodySmall,
                                textDecoration = TextDecoration.LineThrough,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }

                if (cluster.activeItems.isNotEmpty()) {
                    HorizontalDivider()
                    OutlinedTextField(
                        value = newDateIso,
                        onValueChange = { newDateIso = it },
                        label = { Text(if (bn) "নতুন তারিখ (YYYY-MM-DD, PIN লাগবে)" else "Reschedule Date (YYYY-MM-DD)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        OutlinedButton(onClick = { onReschedule(newDateIso.trim()) }, modifier = Modifier.weight(1f)) {
                            Text(if (bn) "তারিখ পরিবর্তন" else "Reschedule", maxLines = 1)
                        }
                        OutlinedButton(onClick = onSnooze, modifier = Modifier.weight(1f)) {
                            Text(if (bn) "১ দিন স্নুজ" else "Snooze 1d", maxLines = 1)
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        Button(onClick = onCompleteAll, modifier = Modifier.weight(1f)) {
                            Text(if (bn) "সব সম্পন্ন" else "Complete All", maxLines = 1)
                        }
                        TextButton(onClick = onCancel, modifier = Modifier.weight(1f)) {
                            Text(if (bn) "বাতিল (PIN)" else "Cancel (PIN)", color = MaterialTheme.colorScheme.error, maxLines = 1)
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text(if (bn) "বন্ধ" else "Close") }
        }
    )
}

@Composable
private fun AddCustomReminderDialog(
    bn: Boolean,
    animals: List<AnimalRecord>,
    todayIso: String,
    onDismiss: () -> Unit,
    onSave: (ReminderCategory, String, String, String, String) -> Unit
) {
    var category by remember { mutableStateOf(ReminderCategory.DEWORMING) }
    var selectedAnimalId by remember { mutableStateOf(animals.firstOrNull()?.id ?: "FARM-ALL") }
    var title by remember { mutableStateOf("") }
    var dueDate by remember { mutableStateOf(todayIso) }
    var notes by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (bn) "+ নতুন স্মার্ট রিমাইন্ডার" else "+ New Smart Reminder") },
        text = {
            Column(
                modifier = Modifier
                    .heightIn(max = 400.dp)
                    .verticalScroll(rememberScrollState())
                    .imePadding(),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(if (bn) "ক্যাটাগরি" else "Category", style = MaterialTheme.typography.labelMedium)
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(ReminderCategory.entries) { cat ->
                        FilterChip(
                            selected = category == cat,
                            onClick = { category = cat },
                            label = { Text(if (bn) cat.bn else cat.en) }
                        )
                    }
                }
                Text(if (bn) "পশু নির্বাচন" else "Target Animal", style = MaterialTheme.typography.labelMedium)
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    item {
                        FilterChip(
                            selected = selectedAnimalId == "FARM-ALL",
                            onClick = { selectedAnimalId = "FARM-ALL" },
                            label = { Text(if (bn) "পুরো খামার" else "Whole Farm") }
                        )
                    }
                    items(animals, key = { it.id }) { a ->
                        FilterChip(
                            selected = selectedAnimalId == a.id,
                            onClick = { selectedAnimalId = a.id },
                            label = {
                                val nm = a.name.trim()
                                Text(if (nm.isNotBlank() && nm != a.id) "$nm (${a.id})" else a.id)
                            }
                        )
                    }
                }
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text(if (bn) "কাজের নাম / টিকা / ওষুধ" else "Reminder Title") },
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = dueDate,
                    onValueChange = { dueDate = it },
                    label = { Text(if (bn) "নির্ধারিত তারিখ (YYYY-MM-DD)" else "Due Date (YYYY-MM-DD)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = notes,
                    onValueChange = { notes = it },
                    label = { Text(if (bn) "নোট (ঐচ্ছিক)" else "Notes") },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            Button(
                onClick = { onSave(category, selectedAnimalId, title.trim(), dueDate.trim(), notes.trim()) },
                enabled = title.isNotBlank() && dueDate.isNotBlank()
            ) {
                Text(if (bn) "সংরক্ষণ করুন" else "Save")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text(if (bn) "বাতিল" else "Cancel") }
        }
    )
}
