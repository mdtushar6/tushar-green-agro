package com.goatfarm.manager

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import dagger.hilt.android.AndroidEntryPoint
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    private val viewModel: FarmViewModel by viewModels()
    private val pendingOpenTab = mutableStateOf<Int?>(null)
    private val pendingGroupKey = mutableStateOf<String?>(null)

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        consumeNotificationIntent(intent)
    }

    private fun consumeNotificationIntent(intent: Intent?) {
        if (intent == null) return
        val openReminders = intent.getBooleanExtra(ReminderNotificationChannels.EXTRA_OPEN_REMINDERS_TAB, false)
        val groupKey = intent.getStringExtra(ReminderNotificationChannels.EXTRA_OPEN_REMINDER_GROUP)
        if (openReminders || !groupKey.isNullOrBlank()) {
            pendingOpenTab.value = 2
            if (!groupKey.isNullOrBlank()) {
                pendingGroupKey.value = groupKey
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        consumeNotificationIntent(intent)

        setContent {
            val state by viewModel.uiState.collectAsState()
            val ctx = LocalContext.current
            val lifecycleOwner = LocalLifecycleOwner.current
            val snackbarHostState = remember { SnackbarHostState() }
            val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
            val scope = rememberCoroutineScope()

            // Live ConnectivityManager online/offline indicator
            var isOnline by remember { mutableStateOf(checkIsOnline(ctx)) }
            DisposableEffect(ctx) {
                val cm = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
                val callback = object : ConnectivityManager.NetworkCallback() {
                    override fun onAvailable(network: Network) { isOnline = checkIsOnline(ctx) }
                    override fun onLost(network: Network) { isOnline = checkIsOnline(ctx) }
                    override fun onCapabilitiesChanged(network: Network, caps: NetworkCapabilities) {
                        isOnline = caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                    }
                }
                val registered = runCatching {
                    val req = NetworkRequest.Builder()
                        .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                        .build()
                    cm?.registerNetworkCallback(req, callback)
                    true
                }.getOrDefault(false)
                onDispose {
                    if (registered) runCatching { cm?.unregisterNetworkCallback(callback) }
                }
            }

            // Animated Splash Screen (2.0s max, tap-to-skip)
            var showSplash by remember { mutableStateOf(true) }
            LaunchedEffect(Unit) {
                delay(2000)
                showSplash = false
            }

            val notifLauncher = rememberLauncherForActivityResult(
                ActivityResultContracts.RequestPermission()
            ) { granted ->
                if (granted) {
                    viewModel.triggerReminderWorkerNow()
                }
            }

            LaunchedEffect(Unit) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    val granted = ContextCompat.checkSelfPermission(
                        ctx,
                        Manifest.permission.POST_NOTIFICATIONS
                    ) == PackageManager.PERMISSION_GRANTED
                    if (!granted) {
                        notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                    }
                }
            }

            DisposableEffect(lifecycleOwner) {
                val observer = LifecycleEventObserver { _, event ->
                    if (event == Lifecycle.Event.ON_RESUME) {
                        isOnline = checkIsOnline(ctx)
                        viewModel.refreshOnAppResume()
                    }
                }
                lifecycleOwner.lifecycle.addObserver(observer)
                onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
            }

            val darkTheme = when (state.theme) {
                ThemeMode.DARK -> true
                ThemeMode.LIGHT -> false
                ThemeMode.SYSTEM -> isSystemInDarkTheme()
            }

            var selectedTab by remember { mutableIntStateOf(0) } // 0=Dash, 1=Animals, 2=Reminders, 3=Hub, 4=Settings/AI
            var activeSection by remember { mutableStateOf(NavSection.DASHBOARD) }
            var farmHubSubTab by remember { mutableIntStateOf(0) }
            var hubProductionType by remember { mutableStateOf("milk") }
            var hubFinanceKind by remember { mutableStateOf("expense") }
            var hubNavPulse by remember { mutableIntStateOf(0) }

            var animalFilterCategory by remember { mutableStateOf<SpeciesCategory?>(null) }
            var animalFilterSpeciesId by remember { mutableStateOf<String?>(null) }
            var animalFilterPulse by remember { mutableIntStateOf(0) }
            var animalOpenAddPulse by remember { mutableIntStateOf(0) }

            var settingsJumpIndex by remember { mutableIntStateOf(0) }
            var settingsJumpPulse by remember { mutableIntStateOf(0) }

            var showQuickAdd by remember { mutableStateOf(false) }
            var showGlobalSearch by remember { mutableStateOf(false) }
            var showConverter by remember { mutableStateOf(false) }
            var showQrScanner by remember { mutableStateOf(false) }
            var pendingInventoryScan by remember { mutableStateOf(false) }
            var unknownScanCode by remember { mutableStateOf<String?>(null) }
            val bn = state.language == AppLanguage.BN

            fun navigateToSection(section: NavSection, openAddAnimal: Boolean = false, subAction: String? = null) {
                activeSection = section
                val dest = FarmRouter.resolveSection(section, openAddAnimal, subAction)
                if (section == NavSection.ANIMALS || section == NavSection.POULTRY) {
                    viewModel.openAnimalProfile(null)
                    animalFilterCategory = dest.speciesCategory
                    animalFilterSpeciesId = dest.speciesId
                    animalFilterPulse++
                    if (dest.openAddAnimal) animalOpenAddPulse++
                }
                dest.hubTab?.let { ht ->
                    farmHubSubTab = ht.ordinal
                    if (dest.productionType != null) hubProductionType = dest.productionType
                    if (dest.financeKind != null) hubFinanceKind = dest.financeKind
                    hubNavPulse++
                }
                dest.settingsJumpIndex?.let { idx ->
                    settingsJumpIndex = idx
                    settingsJumpPulse++
                }
                selectedTab = dest.bottomTab
                scope.launch { drawerState.close() }
            }

            fun navigateToHubTab(hubTab: FarmHubTab) {
                farmHubSubTab = hubTab.ordinal
                hubNavPulse++
                selectedTab = 3
                activeSection = when (hubTab) {
                    FarmHubTab.FINANCE -> NavSection.FINANCE
                    FarmHubTab.QUARANTINE -> NavSection.HEALTH
                    FarmHubTab.HEALTH -> NavSection.HEALTH
                    FarmHubTab.BREEDING -> NavSection.BREEDING
                    FarmHubTab.GROWTH -> NavSection.GROWTH
                    FarmHubTab.INVENTORY -> NavSection.INVENTORY
                    FarmHubTab.PRODUCTION -> NavSection.DAIRY
                    FarmHubTab.FEED_FODDER -> NavSection.FEED
                    FarmHubTab.TASKS -> NavSection.WORKERS
                }
            }

            val openTabReq = pendingOpenTab.value
            val openGroupReq = pendingGroupKey.value
            LaunchedEffect(openTabReq, openGroupReq) {
                if (openTabReq != null) {
                    selectedTab = openTabReq
                    if (openTabReq == 2) activeSection = NavSection.NOTIFICATIONS
                    pendingOpenTab.value = null
                }
                if (!openGroupReq.isNullOrBlank()) {
                    viewModel.selectReminderGroup(openGroupReq)
                    pendingGroupKey.value = null
                }
            }

            LaunchedEffect(state.toastMessage) {
                if (state.toastMessage.isNotBlank()) {
                    snackbarHostState.showSnackbar(state.toastMessage)
                    viewModel.clearToast()
                }
            }

            val activeFarm = remember(state.farms, state.activeFarmId) {
                state.farms.firstOrNull { it.id == state.activeFarmId }
            }
            val todayDueCount = remember(state.reminderItems, state.activeFarmId, state.currentInboxDateIso) {
                val t = state.currentInboxDateIso
                state.reminderItems.count {
                    it.farmId == state.activeFarmId &&
                        !SmartReminderEngine.isTerminalStatus(it.status) &&
                        it.activeDueDate <= t
                }
            }

            FarmTheme(darkTheme = darkTheme) {
                Box(modifier = Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
                    if (!state.appUnlocked && state.pinConfigured) {
                        AppLockOverlay(
                            state = state,
                            onUnlock = viewModel::unlockAppWithPin,
                            onRecoverClick = { viewModel.openCreateOrRecoverPinModal(PinModalMode.RECOVER) }
                        )
                    } else {
                        val inAnimalProfile = selectedTab == 1 && state.selectedProfileAnimalId != null
                        val hasOverlayOrSubNav =
                            drawerState.isOpen ||
                                showQrScanner ||
                                showConverter ||
                                showGlobalSearch ||
                                showQuickAdd ||
                                unknownScanCode != null ||
                                state.selectedReminderGroupKey != null ||
                                inAnimalProfile ||
                                selectedTab != 0 ||
                                activeSection != NavSection.DASHBOARD

                        BackHandler(enabled = hasOverlayOrSubNav) {
                            when {
                                unknownScanCode != null -> unknownScanCode = null
                                showQrScanner -> showQrScanner = false
                                showConverter -> showConverter = false
                                showGlobalSearch -> showGlobalSearch = false
                                showQuickAdd -> showQuickAdd = false
                                state.selectedReminderGroupKey != null -> viewModel.selectReminderGroup(null)
                                drawerState.isOpen -> scope.launch { drawerState.close() }
                                inAnimalProfile -> viewModel.openAnimalProfile(null)
                                else -> {
                                    selectedTab = 0
                                    activeSection = NavSection.DASHBOARD
                                }
                            }
                        }

                        val activeBottomSlot = when {
                            drawerState.isOpen -> 4
                            selectedTab == 0 -> 0
                            selectedTab == 1 -> 1
                            selectedTab == 3 || selectedTab == 4 -> 3
                            else -> 4
                        }

                        ModalNavigationDrawer(
                            drawerState = drawerState,
                            gesturesEnabled = !inAnimalProfile,
                            drawerContent = {
                                FarmNavigationDrawerSheet(
                                    bn = bn,
                                    farmName = activeFarm?.name ?: "Tushar Green Agro",
                                    farms = state.farms,
                                    activeFarmId = state.activeFarmId,
                                    activeSection = activeSection,
                                    themeMode = state.theme,
                                    reminderBadge = todayDueCount,
                                    onClose = { scope.launch { drawerState.close() } },
                                    onOpenScanner = { pendingInventoryScan = false; showQrScanner = true },
                                    onSwitchFarm = { id ->
                                        viewModel.switchFarm(id)
                                        scope.launch { drawerState.close() }
                                    },
                                    onSelectSection = { sec -> navigateToSection(sec) },
                                    onToggleLanguage = {
                                        viewModel.setLanguage(if (bn) AppLanguage.EN else AppLanguage.BN)
                                    },
                                    onCycleTheme = {
                                        val next = when (state.theme) {
                                            ThemeMode.SYSTEM -> ThemeMode.LIGHT
                                            ThemeMode.LIGHT -> ThemeMode.DARK
                                            ThemeMode.DARK -> ThemeMode.SYSTEM
                                        }
                                        viewModel.setTheme(next)
                                    }
                                )
                            }
                        ) {
                            Scaffold(
                                containerColor = MaterialTheme.colorScheme.background,
                                contentWindowInsets = WindowInsets(0, 0, 0, 0),
                                snackbarHost = { SnackbarHost(snackbarHostState) },
                                topBar = {
                                    if (!inAnimalProfile) {
                                        FarmTopAppBar(
                                            farmName = activeFarm?.name ?: "Tushar Green Agro",
                                            role = state.activeRole,
                                            isOnline = isOnline,
                                            badgeCount = todayDueCount,
                                            showLockButton = state.pinConfigured && state.appLockEnabled,
                                            onOpenDrawer = { scope.launch { drawerState.open() } },
                                            onOpenSearch = { showGlobalSearch = true },
                                            onOpenAi = { navigateToSection(NavSection.AI_ADVISOR) },
                                            onOpenReminders = { navigateToSection(NavSection.NOTIFICATIONS) },
                                            onLockApp = { viewModel.lockAppNow() }
                                        )
                                    }
                                },
                                bottomBar = {
                                    if (!inAnimalProfile) {
                                        FarmBottomNavBar(
                                            bn = bn,
                                            activeSlot = activeBottomSlot,
                                            onSelectHome = { navigateToSection(NavSection.DASHBOARD) },
                                            onSelectAnimals = { navigateToSection(NavSection.ANIMALS) },
                                            onQuickAdd = { showQuickAdd = true },
                                            onSelectReports = { navigateToSection(NavSection.REPORTS) },
                                            onOpenMenu = { scope.launch { drawerState.open() } }
                                        )
                                    }
                                }
                            ) { padding ->
                                Box(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .padding(padding)
                                        .then(if (inAnimalProfile) Modifier.statusBarsPadding() else Modifier)
                                ) {
                                    when (selectedTab) {
                                        0 -> DashboardScreen(
                                            state = state,
                                            onRefreshWeather = viewModel::refreshWeather,
                                            onOpenAnimalProfile = { animalId ->
                                                viewModel.openAnimalProfile(animalId)
                                                selectedTab = 1
                                                activeSection = NavSection.ANIMALS
                                            },
                                            onNavigateSection = { sec, openAdd -> navigateToSection(sec, openAdd) },
                                            onOpenSpecies = { speciesId, category ->
                                                viewModel.openAnimalProfile(null)
                                                animalFilterCategory = category
                                                animalFilterSpeciesId = speciesId
                                                animalFilterPulse++
                                                selectedTab = 1
                                                activeSection = if (category == SpeciesCategory.POULTRY) NavSection.POULTRY else NavSection.ANIMALS
                                            },
                                            onNavigateFarmHubTab = { ht -> navigateToHubTab(ht) },
                                            onSwitchFarm = viewModel::switchFarm,
                                            onOpenScanner = { pendingInventoryScan = false; showQrScanner = true },
                                            onQuickAdd = { showQuickAdd = true },
                                            onOpenConverter = { showConverter = true }
                                        )
                                        1 -> AnimalsScreen(
                                            state = state,
                                            viewModel = viewModel,
                                            initialCategory = animalFilterCategory,
                                            initialSpeciesId = animalFilterSpeciesId,
                                            filterPulse = animalFilterPulse,
                                            openAddPulse = animalOpenAddPulse,
                                            onOpenScanner = { pendingInventoryScan = false; showQrScanner = true }
                                        )
                                        2 -> SmartReminderCenterScreen(
                                            state = state,
                                            viewModel = viewModel,
                                            onOpenAnimalProfile = { animalId ->
                                                viewModel.openAnimalProfile(animalId)
                                                selectedTab = 1
                                                activeSection = NavSection.ANIMALS
                                            },
                                            onOpenSettings = { navigateToSection(NavSection.SETTINGS) }
                                        )
                                        3 -> FarmOperationsHubScreen(
                                            state = state,
                                            viewModel = viewModel,
                                            initialSubTab = farmHubSubTab,
                                            initialProductionType = hubProductionType,
                                            initialFinanceKind = hubFinanceKind,
                                            navPulse = hubNavPulse,
                                            onOpenAnimalProfile = { animalId ->
                                                viewModel.openAnimalProfile(animalId)
                                                selectedTab = 1
                                                activeSection = NavSection.ANIMALS
                                            },
                                            onScanBarcode = { pendingInventoryScan = true; showQrScanner = true }
                                        )
                                        4 -> SettingsAndAiScreen(
                                            state = state,
                                            viewModel = viewModel,
                                            jumpToIndex = settingsJumpIndex,
                                            jumpPulse = settingsJumpPulse,
                                            onOpenFinance = { navigateToHubTab(FarmHubTab.FINANCE) }
                                        )
                                        else -> AutomationAndBrainScreen(
                                            state = state,
                                            onRunReminderSync = viewModel::triggerReminderWorkerNow,
                                            onOpenQrScanner = { pendingInventoryScan = false; showQrScanner = true },
                                            onOpenAnimalProfile = { animalId ->
                                                viewModel.openAnimalProfile(animalId)
                                                selectedTab = 1
                                                activeSection = NavSection.ANIMALS
                                            },
                                            onSaveCustomRule = viewModel::saveCustomRule,
                                            onDeleteCustomRule = viewModel::deleteCustomRule,
                                            onCreateFarm = viewModel::createNewFarm
                                        )
                                    }
                                }
                            }
                        }

                        if (!state.setupCompleted && !showSplash) {
                            SetupWizardDialog(
                                state = state,
                                onComplete = viewModel::completeSetupWizard,
                                onSkip = viewModel::skipSetupWizard
                            )
                        }

                        if (showQuickAdd) {
                            QuickAddBottomSheet(
                                bn = bn,
                                onSelectAction = { action ->
                                    navigateToSection(action.section, subAction = action.subAction)
                                },
                                onOpenConverter = { showConverter = true },
                                onDismiss = { showQuickAdd = false }
                            )
                        }

                        if (showGlobalSearch) {
                            GlobalSearchDialog(
                                bn = bn,
                                state = state,
                                onOpenAnimal = { animalId ->
                                    viewModel.openAnimalProfile(animalId)
                                    selectedTab = 1
                                    activeSection = NavSection.ANIMALS
                                },
                                onOpenInventory = { navigateToSection(NavSection.INVENTORY) },
                                onOpenReminders = { navigateToSection(NavSection.NOTIFICATIONS) },
                                onDismiss = { showGlobalSearch = false }
                            )
                        }

                        if (showConverter) {
                            OfflineConverterDialog(
                                bn = bn,
                                onDismiss = { showConverter = false }
                            )
                        }

                        if (showQrScanner) {
                            QrBarcodeScannerDialog(
                                bn = bn,
                                title = if (pendingInventoryScan) {
                                    if (bn) "স্টক বারকোড স্ক্যানার" else "Inventory Barcode Scanner"
                                } else {
                                    if (bn) "QR ও বারকোড স্ক্যানার" else "QR & Barcode Scanner"
                                },
                                onScanned = { raw ->
                                    showQrScanner = false
                                    val farmAnimals = state.animals.filter { it.farmId == state.activeFarmId }
                                    val (matchedAnimal, code) = QrBarcodeDecoder.resolveScannedTarget(raw, farmAnimals)
                                    if (pendingInventoryScan) {
                                        pendingInventoryScan = false
                                        viewModel.setScannedInventoryBarcode(code)
                                        navigateToSection(NavSection.INVENTORY)
                                        viewModel.showToast(if (bn) "বারকোড যুক্ত হয়েছে: $code" else "Barcode captured: $code")
                                    } else if (matchedAnimal != null) {
                                        viewModel.openAnimalProfile(matchedAnimal.id)
                                        selectedTab = 1
                                        activeSection = NavSection.ANIMALS
                                        viewModel.showToast(if (bn) "${matchedAnimal.name} (${matchedAnimal.id}) খোলা হয়েছে" else "Opened ${matchedAnimal.id}")
                                    } else {
                                        val invMatch = state.inventory.firstOrNull {
                                            it.farmId == state.activeFarmId && it.barcode.equals(code, ignoreCase = true)
                                        }
                                        if (invMatch != null) {
                                            navigateToSection(NavSection.INVENTORY)
                                            viewModel.showToast(
                                                if (bn) "স্টক আইটেম: ${invMatch.name} (${invMatch.quantity} ${invMatch.unit})"
                                                else "Stock found: ${invMatch.name}"
                                            )
                                        } else {
                                            unknownScanCode = code
                                        }
                                    }
                                },
                                onDismiss = {
                                    showQrScanner = false
                                    pendingInventoryScan = false
                                }
                            )
                        }

                        val scannedUnknown = unknownScanCode
                        if (scannedUnknown != null) {
                            AlertDialog(
                                onDismissRequest = { unknownScanCode = null },
                                title = { Text(if (bn) "স্ক্যান সম্পন্ন" else "Code Scanned", fontWeight = FontWeight.Bold) },
                                text = {
                                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                        Text(
                                            text = if (bn) "প্রাপ্ত কোড: $scannedUnknown" else "Scanned Value: $scannedUnknown",
                                            fontWeight = FontWeight.SemiBold,
                                            color = MaterialTheme.colorScheme.primary
                                        )
                                        Text(
                                            text = if (bn) "এই কোডটি স্টকে নতুন বারকোড হিসেবে যোগ করতে পারেন অথবা ক্লিপবোর্ডে কপি করতে পারেন।"
                                            else "Add this barcode to Inventory stock or copy it to clipboard.",
                                            style = MaterialTheme.typography.bodySmall
                                        )
                                        Button(
                                            onClick = {
                                                viewModel.setScannedInventoryBarcode(scannedUnknown)
                                                unknownScanCode = null
                                                navigateToSection(NavSection.INVENTORY)
                                            },
                                            modifier = Modifier.fillMaxWidth()
                                        ) {
                                            Text(if (bn) "স্টক ফর্মে বারকোড যোগ করুন" else "Use in Inventory Form")
                                        }
                                        OutlinedButton(
                                            onClick = {
                                                val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                                                cm?.setPrimaryClip(ClipData.newPlainText("ScannedCode", scannedUnknown))
                                                unknownScanCode = null
                                                viewModel.showToast(if (bn) "কপি হয়েছে: $scannedUnknown" else "Copied $scannedUnknown")
                                            },
                                            modifier = Modifier.fillMaxWidth()
                                        ) {
                                            Text(if (bn) "কোড কপি করুন" else "Copy Code")
                                        }
                                    }
                                },
                                confirmButton = {
                                    TextButton(onClick = { unknownScanCode = null }) {
                                        Text(if (bn) "বন্ধ" else "Close")
                                    }
                                }
                            )
                        }
                    }

                    PinSecurityDialog(
                        state = state,
                        onDismiss = viewModel::dismissPinModal,
                        onCreatePin = viewModel::submitCreateMasterPin,
                        onAckBackup = viewModel::acknowledgeRecoveryCodeSaved,
                        onVerifyPin = viewModel::submitVerifyMasterPin,
                        onRecoverPin = viewModel::submitRecoverMasterPin,
                        onSwitchMode = { mode -> viewModel.openCreateOrRecoverPinModal(mode) }
                    )

                    FarmSplashScreen(
                        visible = showSplash,
                        isBengali = state.language == AppLanguage.BN,
                        onSkip = { showSplash = false }
                    )
                }
            }
        }
    }

    private fun checkIsOnline(context: Context): Boolean = runCatching {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return false
        val net = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(net) ?: return false
        caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }.getOrDefault(false)
}
