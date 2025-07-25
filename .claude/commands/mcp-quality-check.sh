#!/bin/bash
# .claude/commands/mcp-quality-check.sh
# MCP Quality Check Script für Senior Dev Standards + Defensive Programming

echo "--- LLM AGENT OPERATING DIRECTIVES ---"
echo ""
echo "🔴 P1: MANDATORY ANALYSIS STOPS (Proceed only if all passed)"
echo "1_RootCause?=>NO_CHANGE_UNTIL_IDENTIFIED"
echo "2_NewLogic?=>IDENTIFY_ARCHITECTURAL_HOME_FIRST(Module/SRP)"
echo "3_ExistsInHome?=>NO_NEW_CODE_IF_REUSABLE(DRY)"
echo "4_IsWorkaround?=>REJECT(REQUIRE_ARCH_FIX)"
echo "5.1_Impact?=>SEARCH_AND_DOCUMENT_FIRST"
echo "5.2_FIX:Commit?=>EXPLAIN_SRP_COMPLIANCE"
echo ""
echo "🛡️ P2: DEFENSIVE IMPLEMENTATION CHECKS (Apply during coding)"
echo "6_InputData?=>VALIDATE_ALL(TrustNothing)"
echo "7_Collections?=>HANDLE_EMPTY_NULL_CASES"
echo "8_Events/API?=>VERIFY_EMISSION_AND_RESPONSE"
echo "9_ErrorPaths?=>IMPLEMENT_LOGGING_AND_FALLBACKS"
echo "10_Contracts?=>DOCUMENT_PRE_POST_CONDITIONS"
echo ""
echo "⚠️ P3: GLOBAL ENFORCEMENT PRINCIPLES (Always active)"
echo "11_StartTask?=>IDENTIFY_ALL_COMPONENTS_FIRST"
echo "12_Interaction?=>ANALYZE_BOTH_SENDER_AND_RECEIVER"
echo "13_StartFix?=>COMPLETE_P1_ANALYSIS_BEFORE_CODE"
echo ""
echo "--- DIRECTIVES END ---"

