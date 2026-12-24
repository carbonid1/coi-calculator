#Requires -Version 7.0
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

$geometry = Add-Type -LiteralPath @(
    "$root/game-mod/CoiCalculatorExporter/FactoryFootprint.cs"
    "$root/tests/bridge-geometry.smoke.cs"
) -PassThru | Where-Object Name -eq BridgeGeometrySmoke
$geometry::Main()

$rules = Add-Type -LiteralPath @(
    "$root/game-mod/MineStorageControl/MineStorageRule.cs"
    "$root/game-mod/MineStorageControl/tests/MineStorageRuleTests.cs"
) -PassThru | Where-Object Name -eq MineStorageRuleTests
$rules::Main()
