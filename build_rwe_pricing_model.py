#!/usr/bin/env python3
"""Build a formula-driven RWE commercial pricing model workbook.

The workbook is intentionally model-driven: Python seeds project/component
architecture, editable rate cards, assumptions, dropdowns, and Excel formulas.
It does not hardcode final project prices, subtotals, or totals.
"""

from __future__ import annotations

from collections import OrderedDict
from pathlib import Path

from openpyxl import Workbook
from openpyxl.chart import BarChart, PieChart, Reference
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.table import Table, TableStyleInfo


PROJECT_TYPES = [
    "Retrospective RWE",
    "Prospective RWE",
    "Registry RWE - India Lean Workforce",
    "Cross-Sectional RWE",
    "Scientific Seminar",
    "Hospital Program",
]


PROJECT_COMPONENTS = OrderedDict(
    [
        (
            "Retrospective RWE",
            [
                "Protocol / Synopsis Development",
                "Variable Mapping / Data Abstraction Framework",
                "CRF / DCF Blueprint or Abstraction Tool Design",
                "Analysis Framework and Output Planning",
                "Ethics Submission Package Preparation",
                "Data Access and Usage Fee",
                "Ethics Committee Fees",
                "Site / MRD / Hospital Staff Support for Record Retrieval",
                "Project Management and Governance",
                "Data Management and Quality Review",
                "Medical / Scientific Review",
                "Biostatistics, Analysis and Findings",
                "Final Report / Study Summary for Sponsor",
            ],
        ),
        (
            "Prospective RWE",
            [
                "Protocol / Synopsis Development",
                "Data Collection Form / eCRF Design and Build",
                "Analysis Framework and Output Planning",
                "Site Onboarding, Training and Study Materials",
                "Ethics Submission Package Preparation",
                "Site Start-up and Administrative Fees",
                "Ethics Committee Fees",
                "Site Staff Support for Prospective Data Capture",
                "Project Management and Governance",
                "Prospective Data Management",
                "Medical / Scientific Oversight",
                "Biostatistics, Analysis and Final Findings",
                "Final Report / Study Summary for Sponsor",
            ],
        ),
        (
            "Registry RWE - India Lean Workforce",
            [
                "Registry Design and Core Protocol Framework",
                "Lean eCRF / Data Collection Tool Design",
                "Analysis Framework and Periodic Output Planning",
                "Site Materials, SOPs and Training Toolkit",
                "Ethics Submission Package Preparation",
                "Site Start-up and Administrative Fees",
                "Ethics Committee Fees",
                "Site Staff Support for Registry Data Entry and Follow-up",
                "Central Project Management and Site Coordination",
                "Refresher Training and Site Engagement Support",
                "Registry Data Management and Quality Review",
                "Scientific Oversight and Medical Review",
                "Periodic Analysis and Insight Generation",
                "Final Registry Report / Annual Summary for Sponsor",
            ],
        ),
        (
            "Cross-Sectional RWE",
            [
                "Study Design and Questionnaire / CRF Framework",
                "Questionnaire / eCRF Design and Build",
                "Analysis Framework and Output Planning",
                "Site Materials and Training Toolkit",
                "Ethics Submission Package Preparation",
                "Site Start-up and Administrative Fees",
                "Ethics Committee Fees",
                "Site Staff Support for One-Time Data Capture",
                "Project Management and Site Coordination",
                "Data Management and Quality Review",
                "Biostatistics, Analysis and Insight Generation",
                "Final Report / Study Summary for Sponsor",
            ],
        ),
        (
            "Scientific Seminar",
            [
                "Program Design Materials for Centres",
                "Data Collection Form Design - Blueprint",
                "Discussions and Meetings with Centres",
                "Data Collection - eCRF",
                "Resources and Tech Fees",
                "Data Access and Usage for Analysis Fee",
                "Data Collection, Analysis and Findings",
                "CME Conduct",
                "CME Summary / Meeting Report for Sponsor",
                "Project Management",
            ],
        ),
        (
            "Hospital Program",
            [
                "Hospital Program - eCRF Template Designing",
                "Hospital Program - Platform and eCRF Development",
                "Hospital Program - Dashboard Blueprint",
                "Hospital Program - Dashboard Design and Development",
                "Hospital Program - Data Processing and Intelligence Engine Platform",
                "Hospital Program - Hospital Onboarding and Centre Management",
                "Hospital Program - Pre-Onboarding CRF Development",
                "Hospital Program - Monthly Doctor Connects",
                "Hospital Program - Software Licensing and Maintenance",
                "Hospital Program - Cloud and Storage Fee",
                "Hospital Program - Annual Analysis Report for Sponsor",
                "Hospital Program - HCP Level Reports",
                "Pass Through Cost - Data Cost",
                "Pass Through Cost - Site Overheads",
                "Pass Through Cost - Doc Hon",
                "Pass Through Cost - Site Support",
                "Pass Through Cost - Printing & Stationary",
                "Pass Through Cost - Travel and Logistics",
                "Pass Through Cost - EC Fee",
            ],
        ),
    ]
)


COMPONENTS = OrderedDict(
    [
        (
            "Protocol / Synopsis Development",
            {
                "bucket": "Setup",
                "basis": "Fixed",
                "unit": "Project",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Initial RWE protocol or synopsis design aligned to observational objectives.",
                "notes": "Complexity multiplier applies.",
                "rate": 250000,
            },
        ),
        (
            "Variable Mapping / Data Abstraction Framework",
            {
                "bucket": "Setup",
                "basis": "Per Form",
                "unit": "Form",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Variable map, abstraction framework, and source-to-output logic.",
                "notes": "Driven by number of forms.",
                "rate": 45000,
            },
        ),
        (
            "CRF / DCF Blueprint or Abstraction Tool Design",
            {
                "bucket": "Setup",
                "basis": "Per Form",
                "unit": "Form",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Blueprint for case report, data capture, or abstraction tools.",
                "notes": "No final cost is stored in the master.",
                "rate": 35000,
            },
        ),
        (
            "Analysis Framework and Output Planning",
            {
                "bucket": "Setup",
                "basis": "Per Output",
                "unit": "Output",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Analysis plan structure, shell outputs, and findings framework.",
                "notes": "Driven by planned outputs.",
                "rate": 75000,
            },
        ),
        (
            "Ethics Submission Package Preparation",
            {
                "bucket": "Setup",
                "basis": "Per Site",
                "unit": "Site",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Preparation of ethics submission pack and site-ready documentation.",
                "notes": "Preparation effort scales with sites.",
                "rate": 15000,
            },
        ),
        (
            "Data Access and Usage Fee",
            {
                "bucket": "Hard External Costs",
                "basis": "Per Patient",
                "unit": "Patient",
                "nature": "External",
                "discount": "No",
                "description": "Pass-through data access and usage fee for available records.",
                "notes": "Editable hard external rate.",
                "rate": 1200,
            },
        ),
        (
            "Ethics Committee Fees",
            {
                "bucket": "Hard External Costs",
                "basis": "Per Site",
                "unit": "Site",
                "nature": "External",
                "discount": "No",
                "description": "External ethics committee charges by participating site.",
                "notes": "Pass-through estimate.",
                "rate": 65000,
            },
        ),
        (
            "Site / MRD / Hospital Staff Support for Record Retrieval",
            {
                "bucket": "Hard External Costs",
                "basis": "Per Patient",
                "unit": "Patient",
                "nature": "External",
                "discount": "No",
                "description": "Site, MRD, or hospital staff support for record retrieval.",
                "notes": "Retrospective record support cost.",
                "rate": 900,
            },
        ),
        (
            "Project Management and Governance",
            {
                "bucket": "Conduct",
                "basis": "Per Month",
                "unit": "Month",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Internal project governance, cadence, and Sponsor coordination.",
                "notes": "Driven by study duration.",
                "rate": 90000,
            },
        ),
        (
            "Data Management and Quality Review",
            {
                "bucket": "Conduct",
                "basis": "Per Patient",
                "unit": "Patient",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Data review, query logic, and quality checks for observational data.",
                "notes": "Driven by patient count.",
                "rate": 450,
            },
        ),
        (
            "Medical / Scientific Review",
            {
                "bucket": "Conduct",
                "basis": "Per Review Round",
                "unit": "Review Round",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Medical and scientific review of study materials and findings.",
                "notes": "Review-round multiplier applies.",
                "rate": 60000,
            },
        ),
        (
            "Biostatistics, Analysis and Findings",
            {
                "bucket": "Conduct",
                "basis": "Per Output",
                "unit": "Output",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Statistical analysis and findings interpretation.",
                "notes": "Driven by output count.",
                "rate": 120000,
            },
        ),
        (
            "Final Report / Study Summary for Sponsor",
            {
                "bucket": "Conduct",
                "basis": "Fixed",
                "unit": "Project",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Final report or study summary prepared for Sponsor use.",
                "notes": "Complexity multiplier applies.",
                "rate": 180000,
            },
        ),
        (
            "Data Collection Form / eCRF Design and Build",
            {
                "bucket": "Setup",
                "basis": "Per Form",
                "unit": "Form",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Design and build of data collection form or eCRF.",
                "notes": "Driven by number of forms.",
                "rate": 45000,
            },
        ),
        (
            "Site Onboarding, Training and Study Materials",
            {
                "bucket": "Setup",
                "basis": "Per Site",
                "unit": "Site",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Onboarding, training assets, and site study materials.",
                "notes": "Training-round multiplier applies.",
                "rate": 30000,
            },
        ),
        (
            "Site Start-up and Administrative Fees",
            {
                "bucket": "Hard External Costs",
                "basis": "Per Site",
                "unit": "Site",
                "nature": "External",
                "discount": "No",
                "description": "External site start-up and administrative fees.",
                "notes": "Pass-through estimate by site.",
                "rate": 75000,
            },
        ),
        (
            "Site Staff Support for Prospective Data Capture",
            {
                "bucket": "Hard External Costs",
                "basis": "Per Patient Per Visit",
                "unit": "Patient Visit",
                "nature": "External",
                "discount": "No",
                "description": "Site staff support for prospective observational data capture.",
                "notes": "Uses follow-up intensity as visit proxy.",
                "rate": 600,
            },
        ),
        (
            "Prospective Data Management",
            {
                "bucket": "Conduct",
                "basis": "Per Patient Per Visit",
                "unit": "Patient Visit",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Ongoing prospective data management and quality review.",
                "notes": "Uses follow-up intensity as visit proxy.",
                "rate": 350,
            },
        ),
        (
            "Medical / Scientific Oversight",
            {
                "bucket": "Conduct",
                "basis": "Per Month",
                "unit": "Month",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Scientific oversight during prospective RWE conduct.",
                "notes": "Review and oversight multipliers apply.",
                "rate": 70000,
            },
        ),
        (
            "Biostatistics, Analysis and Final Findings",
            {
                "bucket": "Conduct",
                "basis": "Per Output",
                "unit": "Output",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Biostatistics, analysis execution, and final findings.",
                "notes": "Driven by planned outputs.",
                "rate": 140000,
            },
        ),
        (
            "Registry Design and Core Protocol Framework",
            {
                "bucket": "Setup",
                "basis": "Fixed",
                "unit": "Project",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Registry design, operating model, and core protocol framework.",
                "notes": "Complexity multiplier applies.",
                "rate": 300000,
            },
        ),
        (
            "Lean eCRF / Data Collection Tool Design",
            {
                "bucket": "Setup",
                "basis": "Per Form",
                "unit": "Form",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Lean eCRF or data collection tool design for registry use.",
                "notes": "Driven by number of forms.",
                "rate": 30000,
            },
        ),
        (
            "Analysis Framework and Periodic Output Planning",
            {
                "bucket": "Setup",
                "basis": "Per Output",
                "unit": "Output",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Periodic analysis framework and planned output design.",
                "notes": "Driven by planned outputs.",
                "rate": 65000,
            },
        ),
        (
            "Site Materials, SOPs and Training Toolkit",
            {
                "bucket": "Setup",
                "basis": "Per Site",
                "unit": "Site",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Site materials, SOPs, and training toolkit for lean registry delivery.",
                "notes": "Training-round multiplier applies.",
                "rate": 25000,
            },
        ),
        (
            "Site Staff Support for Registry Data Entry and Follow-up",
            {
                "bucket": "Hard External Costs",
                "basis": "Per Patient Per Visit",
                "unit": "Patient Visit",
                "nature": "External",
                "discount": "No",
                "description": "Site staff support for registry data entry and follow-up contacts.",
                "notes": "Uses follow-up intensity as visit proxy.",
                "rate": 450,
            },
        ),
        (
            "Central Project Management and Site Coordination",
            {
                "bucket": "Conduct",
                "basis": "Per Site Per Month",
                "unit": "Site-Month",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Central project management and site coordination.",
                "notes": "Driven by sites and duration.",
                "rate": 15000,
            },
        ),
        (
            "Refresher Training and Site Engagement Support",
            {
                "bucket": "Conduct",
                "basis": "Per Site",
                "unit": "Site",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Refresher training and site engagement support.",
                "notes": "Training-round multiplier applies.",
                "rate": 20000,
            },
        ),
        (
            "Registry Data Management and Quality Review",
            {
                "bucket": "Conduct",
                "basis": "Per Patient Per Visit",
                "unit": "Patient Visit",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Registry data management and ongoing quality review.",
                "notes": "Uses follow-up intensity as visit proxy.",
                "rate": 275,
            },
        ),
        (
            "Scientific Oversight and Medical Review",
            {
                "bucket": "Conduct",
                "basis": "Per Review Round",
                "unit": "Review Round",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Scientific oversight and medical review of registry outputs.",
                "notes": "Review-round multiplier applies.",
                "rate": 70000,
            },
        ),
        (
            "Periodic Analysis and Insight Generation",
            {
                "bucket": "Conduct",
                "basis": "Per Output",
                "unit": "Output",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Periodic analysis and insight generation for registry reporting.",
                "notes": "Driven by planned outputs.",
                "rate": 90000,
            },
        ),
        (
            "Final Registry Report / Annual Summary for Sponsor",
            {
                "bucket": "Conduct",
                "basis": "Fixed",
                "unit": "Project",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Final registry report or annual Sponsor summary.",
                "notes": "Complexity multiplier applies.",
                "rate": 200000,
            },
        ),
        (
            "Study Design and Questionnaire / CRF Framework",
            {
                "bucket": "Setup",
                "basis": "Fixed",
                "unit": "Project",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Cross-sectional study design and questionnaire or CRF framework.",
                "notes": "Complexity multiplier applies.",
                "rate": 180000,
            },
        ),
        (
            "Questionnaire / eCRF Design and Build",
            {
                "bucket": "Setup",
                "basis": "Per Form",
                "unit": "Form",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Questionnaire or eCRF design and build.",
                "notes": "Driven by number of forms.",
                "rate": 30000,
            },
        ),
        (
            "Site Materials and Training Toolkit",
            {
                "bucket": "Setup",
                "basis": "Per Site",
                "unit": "Site",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Site materials and training toolkit for one-time data capture.",
                "notes": "Training-round multiplier applies.",
                "rate": 20000,
            },
        ),
        (
            "Site Staff Support for One-Time Data Capture",
            {
                "bucket": "Hard External Costs",
                "basis": "Per Patient",
                "unit": "Patient",
                "nature": "External",
                "discount": "No",
                "description": "Site staff support for one-time cross-sectional data capture.",
                "notes": "Driven by patient count.",
                "rate": 550,
            },
        ),
        (
            "Project Management and Site Coordination",
            {
                "bucket": "Conduct",
                "basis": "Per Site Per Month",
                "unit": "Site-Month",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Project management and site coordination.",
                "notes": "Driven by sites and duration.",
                "rate": 12000,
            },
        ),
        (
            "Biostatistics, Analysis and Insight Generation",
            {
                "bucket": "Conduct",
                "basis": "Per Output",
                "unit": "Output",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Biostatistics, analysis, and insight generation.",
                "notes": "Driven by planned outputs.",
                "rate": 100000,
            },
        ),
        (
            "Program Design Materials for Centres",
            {
                "bucket": "Setup",
                "basis": "Fixed",
                "unit": "Program",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Program design materials for participating centres.",
                "notes": "Seminar program setup.",
                "rate": 150000,
            },
        ),
        (
            "Data Collection Form Design - Blueprint",
            {
                "bucket": "Setup",
                "basis": "Per Form",
                "unit": "Form",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Data collection form design blueprint.",
                "notes": "Driven by number of forms.",
                "rate": 30000,
            },
        ),
        (
            "Discussions and Meetings with Centres",
            {
                "bucket": "Conduct",
                "basis": "Per Site",
                "unit": "Centre",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Discussions and meetings with centres.",
                "notes": "Uses number of sites as centre proxy.",
                "rate": 25000,
            },
        ),
        (
            "Data Collection - eCRF",
            {
                "bucket": "Conduct",
                "basis": "Per Form",
                "unit": "Form",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Data collection eCRF execution support.",
                "notes": "Driven by number of forms.",
                "rate": 40000,
            },
        ),
        (
            "Resources and Tech Fees",
            {
                "bucket": "Hard External Costs",
                "basis": "Fixed",
                "unit": "Program",
                "nature": "External",
                "discount": "No",
                "description": "Technology and resource fees for seminar support.",
                "notes": "Editable hard external cost.",
                "rate": 125000,
            },
        ),
        (
            "Data Access and Usage for Analysis Fee",
            {
                "bucket": "Hard External Costs",
                "basis": "Per Patient",
                "unit": "Patient",
                "nature": "External",
                "discount": "No",
                "description": "Data access and usage fee for analysis.",
                "notes": "Driven by patient count.",
                "rate": 900,
            },
        ),
        (
            "Data Collection, Analysis and Findings",
            {
                "bucket": "Conduct",
                "basis": "Per Output",
                "unit": "Output",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Data collection support, analysis, and findings.",
                "notes": "Driven by number of outputs.",
                "rate": 45000,
            },
        ),
        (
            "CME Conduct",
            {
                "bucket": "Conduct",
                "basis": "Per Site",
                "unit": "Centre",
                "nature": "External",
                "discount": "No",
                "description": "CME conduct costs by centre.",
                "notes": "Uses number of sites as centre proxy.",
                "rate": 90000,
            },
        ),
        (
            "CME Summary / Meeting Report for Sponsor",
            {
                "bucket": "Conduct",
                "basis": "Fixed",
                "unit": "Program",
                "nature": "Internal",
                "discount": "Yes",
                "description": "CME summary or meeting report for Sponsor.",
                "notes": "Complexity multiplier applies.",
                "rate": 120000,
            },
        ),
        (
            "Project Management",
            {
                "bucket": "Conduct",
                "basis": "Per Month",
                "unit": "Month",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Program project management and Sponsor coordination.",
                "notes": "Driven by duration.",
                "rate": 80000,
            },
        ),
        (
            "Hospital Program - eCRF Template Designing",
            {
                "bucket": "Setup",
                "basis": "Fixed",
                "unit": "Program",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Paper-format eCRF template design for the Sponsor-facing hospital program.",
                "notes": "Configured for up to 15 pages; complexity multiplier applies.",
                "rate": 165000,
            },
        ),
        (
            "Hospital Program - Platform and eCRF Development",
            {
                "bucket": "Setup",
                "basis": "Fixed",
                "unit": "Program",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Platform and eCRF development for program data capture.",
                "notes": "Configured for up to 15 pages; complexity multiplier applies.",
                "rate": 285000,
            },
        ),
        (
            "Hospital Program - Dashboard Blueprint",
            {
                "bucket": "Setup",
                "basis": "Fixed",
                "unit": "Program",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Dashboarding design and Excel blueprint for Sponsor review.",
                "notes": "Complexity and review assumptions apply.",
                "rate": 125000,
            },
        ),
        (
            "Hospital Program - Dashboard Design and Development",
            {
                "bucket": "Setup",
                "basis": "Fixed",
                "unit": "Program",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Dashboard design, development, and QA for program monitoring.",
                "notes": "Complexity multiplier applies.",
                "rate": 255000,
            },
        ),
        (
            "Hospital Program - Data Processing and Intelligence Engine Platform",
            {
                "bucket": "Setup",
                "basis": "Fixed",
                "unit": "Program",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Data processing, analytics layer, and dashboard platform configuration.",
                "notes": "Complexity multiplier applies.",
                "rate": 420000,
            },
        ),
        (
            "Hospital Program - Hospital Onboarding and Centre Management",
            {
                "bucket": "Conduct",
                "basis": "Per Site",
                "unit": "Hospital",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Hospital onboarding, engagement effort, and centre management.",
                "notes": "Uses Number of Sites as hospital count.",
                "rate": 95000,
            },
        ),
        (
            "Hospital Program - Pre-Onboarding CRF Development",
            {
                "bucket": "Conduct",
                "basis": "Per Site",
                "unit": "Hospital",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Pre-onboarding CRF development touchpoints with hospital teams.",
                "notes": "Assumes two touchpoints of two hours each.",
                "rate": 35000,
            },
        ),
        (
            "Hospital Program - Monthly Doctor Connects",
            {
                "bucket": "Conduct",
                "basis": "Per Site",
                "unit": "Hospital-Year",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Doctor connects for tool walkthrough, query resolution, and data extraction support.",
                "notes": "Uses Number of Sites as hospital count; rate represents annual connect effort per hospital.",
                "rate": 75000,
            },
        ),
        (
            "Hospital Program - Software Licensing and Maintenance",
            {
                "bucket": "Hard External Costs",
                "basis": "Fixed",
                "unit": "Annual Platform Fee",
                "nature": "External",
                "discount": "No",
                "description": "Annual software licensing and maintenance for the Sponsor-facing platform.",
                "notes": "Editable fixed annual platform fee.",
                "rate": 600000,
            },
        ),
        (
            "Hospital Program - Cloud and Storage Fee",
            {
                "bucket": "Hard External Costs",
                "basis": "Per Site",
                "unit": "Hospital-Year",
                "nature": "External",
                "discount": "No",
                "description": "Cloud and storage unit-based pricing that scales with hospital count.",
                "notes": "Uses Number of Sites as hospital count.",
                "rate": 15000,
            },
        ),
        (
            "Hospital Program - Annual Analysis Report for Sponsor",
            {
                "bucket": "Conduct",
                "basis": "Fixed",
                "unit": "Annual Report",
                "nature": "Internal",
                "discount": "Yes",
                "description": "Comprehensive annual report for the Sponsor team covering all hospitals in a predefined format.",
                "notes": "Includes insight generation, contextual analysis, program assessment, and senior review.",
                "rate": 360000,
            },
        ),
        (
            "Hospital Program - HCP Level Reports",
            {
                "bucket": "Conduct",
                "basis": "Per Output",
                "unit": "HCP Report",
                "nature": "Internal",
                "discount": "Yes",
                "description": "HCP level reporting shared every six months as configured by report count.",
                "notes": "Uses Number of Outputs as HCP reports per year.",
                "rate": 28000,
            },
        ),
        (
            "Pass Through Cost - Data Cost",
            {
                "bucket": "Pass Through Cost",
                "basis": "Per Patient",
                "unit": "Record / Patient",
                "nature": "External",
                "discount": "No",
                "description": "External data cost per record or patient.",
                "notes": "Data Cost field on dashboard; editable rate and record count.",
                "rate": 3000,
            },
        ),
        (
            "Pass Through Cost - Site Overheads",
            {
                "bucket": "Pass Through Cost",
                "basis": "Per Site",
                "unit": "Hospital",
                "nature": "External",
                "discount": "No",
                "description": "Site-level overheads and hospital administrative pass-throughs.",
                "notes": "Pass Through Cost item; values are indicative and configurable.",
                "rate": 25000,
            },
        ),
        (
            "Pass Through Cost - Doc Hon",
            {
                "bucket": "Pass Through Cost",
                "basis": "Per Site",
                "unit": "Hospital",
                "nature": "External",
                "discount": "No",
                "description": "Doctor honorarium pass-through assumption.",
                "notes": "Editable pass-through assumption.",
                "rate": 30000,
            },
        ),
        (
            "Pass Through Cost - Site Support",
            {
                "bucket": "Pass Through Cost",
                "basis": "Per Site",
                "unit": "Hospital",
                "nature": "External",
                "discount": "No",
                "description": "Site support pass-through cost per hospital.",
                "notes": "Separated from professional service fees.",
                "rate": 20000,
            },
        ),
        (
            "Pass Through Cost - Printing & Stationary",
            {
                "bucket": "Pass Through Cost",
                "basis": "Per Site",
                "unit": "Hospital",
                "nature": "External",
                "discount": "No",
                "description": "Printing and stationary cost per hospital.",
                "notes": "Values are indicative and configurable.",
                "rate": 5000,
            },
        ),
        (
            "Pass Through Cost - Travel and Logistics",
            {
                "bucket": "Pass Through Cost",
                "basis": "Per Site Per Onsite Visit",
                "unit": "Hospital Visit",
                "nature": "External",
                "discount": "No",
                "description": "Travel and logistics cost for onsite hospital visits.",
                "notes": "Units use hospital count multiplied by onsite visits per hospital from Pass Through Cost assumptions.",
                "rate": 18000,
            },
        ),
        (
            "Pass Through Cost - EC Fee",
            {
                "bucket": "Pass Through Cost",
                "basis": "Per Site",
                "unit": "Hospital",
                "nature": "External",
                "discount": "No",
                "description": "Ethics committee fee per hospital.",
                "notes": "Reimbursable at actuals or as agreed commercial assumptions.",
                "rate": 35000,
            },
        ),
    ]
)


SHEETS = [
    "Inputs",
    "Project_Type_Master",
    "Component_Master",
    "Rate_Card",
    "Assumptions",
    "Calc_Engine",
    "Selected_Components",
    "Summary",
    "Dashboard",
]

PRICING_BASES = [
    "Fixed",
    "Per Site",
    "Per Patient",
    "Per Month",
    "Per Form",
    "Per Output",
    "Per Review Round",
    "Per Site Per Month",
    "Per Patient Per Visit",
    "Per Site Per Onsite Visit",
]

BUCKETS = ["Setup", "Hard External Costs", "Conduct", "Pass Through Cost"]
COST_NATURES = ["Internal", "External"]
YES_NO = ["Yes", "No"]
COMPLEXITY_LEVELS = ["Low", "Medium", "High"]
FOLLOW_UP_LEVELS = ["Low", "Medium", "High"]

OUTPUT_DIR = Path(__file__).resolve().parent / "outputs" / "rwe_pricing_model"
OUTPUT_FILE = OUTPUT_DIR / "RWE_Commercial_Pricing_Model.xlsx"
MAX_ENGINE_ROWS = 180
MAX_SELECTED_ROWS = 80


COLORS = {
    "navy": "17365D",
    "blue": "1F4E78",
    "sky": "D9EAF7",
    "green": "E2F0D9",
    "grey": "F2F2F2",
    "orange": "FCE4D6",
    "white": "FFFFFF",
    "black": "000000",
}

THIN_GREY = Side(style="thin", color="D9E2F3")
MEDIUM_BLUE = Side(style="medium", color=COLORS["blue"])
CURRENCY_FORMAT = '"INR" #,##0'
MULTIPLIER_FORMAT = "0.00x"


def list_formula(values: list[str]) -> str:
    return '"' + ",".join(values) + '"'


def style_title(ws, title: str, end_col: int) -> None:
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=end_col)
    cell = ws.cell(row=1, column=1, value=title)
    cell.font = Font(color=COLORS["white"], bold=True, size=14)
    cell.fill = PatternFill("solid", fgColor=COLORS["navy"])
    cell.alignment = Alignment(horizontal="left", vertical="center")
    ws.row_dimensions[1].height = 24


def style_headers(ws, row: int, start_col: int, end_col: int) -> None:
    for col in range(start_col, end_col + 1):
        cell = ws.cell(row=row, column=col)
        cell.font = Font(color=COLORS["white"], bold=True)
        cell.fill = PatternFill("solid", fgColor=COLORS["blue"])
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = Border(top=MEDIUM_BLUE, bottom=MEDIUM_BLUE)


def style_range_borders(ws, min_row: int, max_row: int, min_col: int, max_col: int) -> None:
    for row in ws.iter_rows(min_row=min_row, max_row=max_row, min_col=min_col, max_col=max_col):
        for cell in row:
            cell.border = Border(left=THIN_GREY, right=THIN_GREY, top=THIN_GREY, bottom=THIN_GREY)
            cell.alignment = Alignment(vertical="top", wrap_text=True)


def add_table(ws, name: str, ref: str) -> None:
    table = Table(displayName=name, ref=ref)
    table.tableStyleInfo = TableStyleInfo(
        name="TableStyleMedium2",
        showFirstColumn=False,
        showLastColumn=False,
        showRowStripes=True,
        showColumnStripes=False,
    )
    ws.add_table(table)


def add_dropdown(ws, cell_range: str, values: list[str], allow_blank: bool = False) -> None:
    dv = DataValidation(type="list", formula1=list_formula(values), allow_blank=allow_blank)
    dv.error = "Select a value from the dropdown."
    dv.errorTitle = "Invalid selection"
    ws.add_data_validation(dv)
    dv.add(cell_range)


def add_whole_number_validation(ws, cell_range: str, minimum: int, maximum: int) -> None:
    dv = DataValidation(
        type="whole",
        operator="between",
        formula1=str(minimum),
        formula2=str(maximum),
        allow_blank=False,
    )
    dv.error = f"Enter a whole number between {minimum} and {maximum}."
    dv.errorTitle = "Invalid input"
    ws.add_data_validation(dv)
    dv.add(cell_range)


def add_decimal_validation(ws, cell_range: str, minimum: float = 0.0) -> None:
    dv = DataValidation(
        type="decimal",
        operator="greaterThanOrEqual",
        formula1=str(minimum),
        allow_blank=False,
    )
    dv.error = f"Enter a number greater than or equal to {minimum}."
    dv.errorTitle = "Invalid input"
    ws.add_data_validation(dv)
    dv.add(cell_range)


def autosize(ws, widths: dict[str, int] | None = None, max_width: int = 45) -> None:
    widths = widths or {}
    for col in range(1, ws.max_column + 1):
        letter = get_column_letter(col)
        if letter in widths:
            ws.column_dimensions[letter].width = widths[letter]
            continue
        max_len = 0
        for cell in ws[letter]:
            value = "" if cell.value is None else str(cell.value)
            max_len = max(max_len, len(value))
        ws.column_dimensions[letter].width = min(max(max_len + 2, 10), max_width)


def freeze_and_filter(ws, freeze_cell: str, header_row: int, max_col: int, max_row: int) -> None:
    ws.freeze_panes = freeze_cell
    ws.auto_filter.ref = f"A{header_row}:{get_column_letter(max_col)}{max_row}"


def build_inputs(ws) -> None:
    style_title(ws, "Inputs", 4)
    ws["A3"] = "Input"
    ws["B3"] = "Editable Value"
    ws["C3"] = "Notes"
    style_headers(ws, 3, 1, 3)

    rows = [
        ("Project Type", PROJECT_TYPES[0], "Dropdown drives component selection and pricing model."),
        ("Number of Sites", 8, "Site or centre count."),
        ("Number of Patients", 500, "Patient or record count."),
        ("Study Duration (Months)", 6, "Duration used for monthly and site-month costs."),
        ("Number of Forms", 4, "CRF, DCF, eCRF, questionnaire, or abstraction form count."),
        ("Number of Outputs", 3, "Planned tables, figures, listings, dashboards, or report outputs."),
        ("Number of Review Rounds", 2, "Scientific, medical, and Sponsor review cycles."),
        ("Complexity Level", "Medium", "Multiplier maintained in Assumptions."),
        ("Follow-up Intensity", "Medium", "Visit proxy maintained in Assumptions."),
        ("Training Rounds", 1, "Additional training or refresher rounds."),
        ("Use Project Type Components?", "Yes", "Yes uses mapped default scope. No uses manual include flags in Calc_Engine."),
    ]

    for idx, row in enumerate(rows, start=4):
        ws.cell(idx, 1, row[0])
        ws.cell(idx, 2, row[1])
        ws.cell(idx, 3, row[2])

    add_dropdown(ws, "B4", PROJECT_TYPES)
    add_whole_number_validation(ws, "B5", 0, 500)
    add_whole_number_validation(ws, "B6", 0, 100000)
    add_whole_number_validation(ws, "B7", 0, 120)
    add_whole_number_validation(ws, "B8", 0, 100)
    add_whole_number_validation(ws, "B9", 0, 100)
    add_whole_number_validation(ws, "B10", 0, 5)
    add_dropdown(ws, "B11", COMPLEXITY_LEVELS)
    add_dropdown(ws, "B12", FOLLOW_UP_LEVELS)
    add_whole_number_validation(ws, "B13", 0, 5)
    add_dropdown(ws, "B14", YES_NO)

    for row in range(4, 15):
        ws.cell(row, 2).fill = PatternFill("solid", fgColor=COLORS["green"])
        ws.cell(row, 2).font = Font(bold=True)
    style_range_borders(ws, 3, 14, 1, 3)
    add_table(ws, "tbl_inputs", "A3:C14")
    autosize(ws, {"A": 32, "B": 38, "C": 70})


def build_project_type_master(ws) -> None:
    style_title(ws, "Project_Type_Master", 3)
    headers = ["Project Type", "Component Name", "Include by Default"]
    for col, header in enumerate(headers, start=1):
        ws.cell(3, col, header)
    style_headers(ws, 3, 1, 3)

    row = 4
    for project_type, components in PROJECT_COMPONENTS.items():
        for component in components:
            ws.cell(row, 1, project_type)
            ws.cell(row, 2, component)
            ws.cell(row, 3, "Yes")
            row += 1

    last_row = row - 1
    add_dropdown(ws, f"A4:A{last_row}", PROJECT_TYPES)
    add_dropdown(ws, f"C4:C{last_row}", YES_NO)
    style_range_borders(ws, 3, last_row, 1, 3)
    add_table(ws, "tbl_project_type_master", f"A3:C{last_row}")
    freeze_and_filter(ws, "A4", 3, 3, last_row)
    autosize(ws, {"A": 34, "B": 66, "C": 20})


def build_component_master(ws) -> None:
    style_title(ws, "Component_Master", 8)
    headers = [
        "Component Name",
        "Bucket",
        "Pricing Basis",
        "Unit Type",
        "Cost Nature",
        "Discount Eligible",
        "Description",
        "Notes",
    ]
    for col, header in enumerate(headers, start=1):
        ws.cell(3, col, header)
    style_headers(ws, 3, 1, len(headers))

    for row_idx, (component, attrs) in enumerate(COMPONENTS.items(), start=4):
        ws.cell(row_idx, 1, component)
        ws.cell(row_idx, 2, attrs["bucket"])
        ws.cell(row_idx, 3, attrs["basis"])
        ws.cell(row_idx, 4, attrs["unit"])
        ws.cell(row_idx, 5, attrs["nature"])
        ws.cell(row_idx, 6, attrs["discount"])
        ws.cell(row_idx, 7, attrs["description"])
        ws.cell(row_idx, 8, attrs["notes"])

    last_row = len(COMPONENTS) + 3
    add_dropdown(ws, f"B4:B{last_row}", BUCKETS)
    add_dropdown(ws, f"C4:C{last_row}", PRICING_BASES)
    add_dropdown(ws, f"E4:E{last_row}", COST_NATURES)
    add_dropdown(ws, f"F4:F{last_row}", YES_NO)
    style_range_borders(ws, 3, last_row, 1, 8)
    add_table(ws, "tbl_component_master", f"A3:H{last_row}")
    freeze_and_filter(ws, "A4", 3, 8, last_row)
    autosize(
        ws,
        {"A": 58, "B": 22, "C": 24, "D": 16, "E": 16, "F": 18, "G": 66, "H": 44},
    )


def build_rate_card(ws) -> None:
    style_title(ws, "Rate_Card", 6)
    headers = ["Component Name", "Pricing Basis", "Unit Rate", "Currency", "Editable", "Notes"]
    for col, header in enumerate(headers, start=1):
        ws.cell(3, col, header)
    style_headers(ws, 3, 1, len(headers))

    for row_idx, (component, attrs) in enumerate(COMPONENTS.items(), start=4):
        ws.cell(row_idx, 1, component)
        ws.cell(row_idx, 2, attrs["basis"])
        ws.cell(row_idx, 3, attrs["rate"])
        ws.cell(row_idx, 4, "INR")
        ws.cell(row_idx, 5, "Yes")
        ws.cell(row_idx, 6, "Editable unit rate; final pricing is calculated in Calc_Engine.")
        ws.cell(row_idx, 3).number_format = CURRENCY_FORMAT
        ws.cell(row_idx, 3).fill = PatternFill("solid", fgColor=COLORS["green"])

    last_row = len(COMPONENTS) + 3
    add_decimal_validation(ws, f"C4:C{last_row}", 0)
    style_range_borders(ws, 3, last_row, 1, 6)
    add_table(ws, "tbl_rate_card", f"A3:F{last_row}")
    freeze_and_filter(ws, "A4", 3, 6, last_row)
    autosize(ws, {"A": 58, "B": 24, "C": 18, "D": 12, "E": 12, "F": 66})


def build_assumptions(ws) -> None:
    style_title(ws, "Assumptions", 5)
    sections = [
        (3, ["Complexity Level", "Multiplier"], [("Low", 0.85), ("Medium", 1.00), ("High", 1.25)]),
        (
            9,
            ["Follow-up Intensity", "Multiplier", "Visit Proxy"],
            [("Low", 0.75, 1), ("Medium", 1.00, 2), ("High", 1.35, 4)],
        ),
        (
            15,
            ["Training Rounds", "Multiplier"],
            [(0, 0.80), (1, 1.00), (2, 1.15), (3, 1.30), (4, 1.45), (5, 1.60)],
        ),
        (
            24,
            ["Review Rounds", "Multiplier"],
            [(0, 0.85), (1, 1.00), (2, 1.10), (3, 1.20), (4, 1.35), (5, 1.50)],
        ),
    ]

    for start_row, headers, data_rows in sections:
        for col, header in enumerate(headers, start=1):
            ws.cell(start_row, col, header)
        style_headers(ws, start_row, 1, len(headers))
        for r_offset, data in enumerate(data_rows, start=1):
            for col, value in enumerate(data, start=1):
                ws.cell(start_row + r_offset, col, value)
                if col > 1:
                    ws.cell(start_row + r_offset, col).fill = PatternFill("solid", fgColor=COLORS["green"])
                    ws.cell(start_row + r_offset, col).number_format = MULTIPLIER_FORMAT if col == 2 else "0.00"
        style_range_borders(ws, start_row, start_row + len(data_rows), 1, len(headers))

    ws["A33"] = "Risk Multiplier"
    ws["B33"] = 1.00
    ws["C33"] = "Optional editable commercial risk multiplier."
    style_headers(ws, 33, 1, 3)
    ws["B33"].fill = PatternFill("solid", fgColor=COLORS["green"])
    ws["B33"].number_format = MULTIPLIER_FORMAT
    style_range_borders(ws, 33, 34, 1, 3)

    ws["A36"] = "Pass Through Cost Assumption"
    ws["B36"] = "Editable Value"
    ws["C36"] = "Notes"
    style_headers(ws, 36, 1, 3)
    ptc_rows = [
        ("Pass Through Cost Markup", 0.00, "Default markup on Pass Through Cost is 0%."),
        ("Pass Through Cost Contingency", 0.00, "Default contingency on Pass Through Cost is 0%."),
        ("Onsite Visits per Hospital in Year 1", 2, "Used for Travel and Logistics."),
    ]
    for row_idx, row_data in enumerate(ptc_rows, start=37):
        for col, value in enumerate(row_data, start=1):
            ws.cell(row_idx, col, value)
        ws.cell(row_idx, 2).fill = PatternFill("solid", fgColor=COLORS["green"])
        ws.cell(row_idx, 2).number_format = "0%" if row_idx in (37, 38) else "0"
    style_range_borders(ws, 36, 39, 1, 3)

    add_decimal_validation(ws, "B4:B6", 0)
    add_decimal_validation(ws, "B10:C12", 0)
    add_decimal_validation(ws, "B16:B21", 0)
    add_decimal_validation(ws, "B25:B30", 0)
    add_decimal_validation(ws, "B33", 0)
    add_decimal_validation(ws, "B37:B39", 0)
    autosize(ws, {"A": 28, "B": 18, "C": 40})


def engine_quantity_formula(row: int) -> str:
    return (
        f'=IF($A{row}="","",SWITCH($C{row},'
        '"Fixed",1,'
        '"Per Site",Inputs!$B$5,'
        '"Per Patient",Inputs!$B$6,'
        '"Per Month",Inputs!$B$7,'
        '"Per Form",Inputs!$B$8,'
        '"Per Output",Inputs!$B$9,'
        '"Per Review Round",Inputs!$B$10,'
        '"Per Site Per Month",Inputs!$B$5*Inputs!$B$7,'
        '"Per Patient Per Visit",Inputs!$B$6*IFERROR(VLOOKUP(Inputs!$B$12,Assumptions!$A$10:$C$12,3,FALSE),1),'
        '"Per Site Per Onsite Visit",Inputs!$B$5*Assumptions!$B$39,'
        "0))"
    )


def engine_multiplier_formula(row: int) -> str:
    return (
        f'=IF($A{row}="","",'
        f'IF($B{row}="Pass Through Cost",(1+Assumptions!$B$37)*(1+Assumptions!$B$38),'
        f'IF($E{row}="External",1,IFERROR(VLOOKUP(Inputs!$B$11,Assumptions!$A$4:$B$6,2,FALSE),1))'
        f'*IF(OR(ISNUMBER(SEARCH("Training",$A{row})),ISNUMBER(SEARCH("Toolkit",$A{row})),'
        f'ISNUMBER(SEARCH("Site Engagement",$A{row}))),'
        "IFERROR(VLOOKUP(Inputs!$B$13,Assumptions!$A$16:$B$21,2,FALSE),1),1)"
        f'*IF(OR(ISNUMBER(SEARCH("Review",$A{row})),ISNUMBER(SEARCH("Oversight",$A{row}))),'
        "IFERROR(VLOOKUP(Inputs!$B$10,Assumptions!$A$25:$B$30,2,FALSE),1),1)"
        f'*IF(OR($C{row}="Per Patient Per Visit",ISNUMBER(SEARCH("Follow-up",$A{row}))),'
        "IFERROR(VLOOKUP(Inputs!$B$12,Assumptions!$A$10:$B$12,2,FALSE),1),1)"
        "*IFERROR(Assumptions!$B$33,1)"
        "))"
    )


def engine_quantity_label_formula(row: int) -> str:
    return (
        f'=IF($A{row}="","",SWITCH($C{row},'
        '"Fixed","1 project",'
        '"Per Site",Inputs!$B$5&" sites",'
        '"Per Patient",Inputs!$B$6&" patients",'
        '"Per Month",Inputs!$B$7&" months",'
        '"Per Form",Inputs!$B$8&" forms",'
        '"Per Output",Inputs!$B$9&" outputs",'
        '"Per Review Round",Inputs!$B$10&" rounds",'
        '"Per Site Per Month",Inputs!$B$5&" sites x "&Inputs!$B$7&" months",'
        '"Per Patient Per Visit",Inputs!$B$6&" patients x "&IFERROR(VLOOKUP(Inputs!$B$12,Assumptions!$A$10:$C$12,3,FALSE),1)&" visit proxy",'
        '"Per Site Per Onsite Visit",Inputs!$B$5&" sites x "&Assumptions!$B$39&" onsite visits",'
        '""'
        "))"
    )


def build_calc_engine(ws) -> None:
    style_title(ws, "Calc_Engine", 15)
    headers = [
        "Component Name",
        "Bucket",
        "Pricing Basis",
        "Unit Type",
        "Cost Nature",
        "Discount Eligible",
        "Default Include?",
        "Manual Include?",
        "Selected?",
        "Quantity Driver",
        "Unit Rate",
        "Multiplier",
        "Total Cost",
        "Quantity Label",
        "Notes",
    ]
    for col, header in enumerate(headers, start=1):
        ws.cell(3, col, header)
    style_headers(ws, 3, 1, len(headers))

    for row in range(4, MAX_ENGINE_ROWS + 1):
        ws.cell(row, 1, f'=IF(Component_Master!A{row}="","",Component_Master!A{row})')
        for col, master_col in enumerate(range(2, 7), start=2):
            ws.cell(
                row,
                col,
                f'=IF($A{row}="","",IFERROR(VLOOKUP($A{row},Component_Master!$A:$H,{master_col},FALSE),""))',
            )
        ws.cell(
            row,
            7,
            f'=IF($A{row}="","",IF(COUNTIFS(Project_Type_Master!$A:$A,Inputs!$B$4,'
            f'Project_Type_Master!$B:$B,$A{row},Project_Type_Master!$C:$C,"Yes")>0,"Yes","No"))',
        )
        ws.cell(row, 8, "No")
        ws.cell(row, 9, f'=IF($A{row}="","",IF(Inputs!$B$14="Yes",$G{row},$H{row}))')
        ws.cell(row, 10, engine_quantity_formula(row))
        ws.cell(row, 11, f'=IF($A{row}="","",IFERROR(VLOOKUP($A{row},Rate_Card!$A:$F,3,FALSE),0))')
        ws.cell(row, 12, engine_multiplier_formula(row))
        ws.cell(row, 13, f'=IF($I{row}<>"Yes",0,$J{row}*$K{row}*$L{row})')
        ws.cell(row, 14, engine_quantity_label_formula(row))
        ws.cell(row, 15, f'=IF($A{row}="","",IFERROR(VLOOKUP($A{row},Component_Master!$A:$H,8,FALSE),""))')
        ws.cell(row, 11).number_format = CURRENCY_FORMAT
        ws.cell(row, 12).number_format = MULTIPLIER_FORMAT
        ws.cell(row, 13).number_format = CURRENCY_FORMAT

    add_dropdown(ws, f"H4:H{MAX_ENGINE_ROWS}", YES_NO)
    style_range_borders(ws, 3, MAX_ENGINE_ROWS, 1, 15)
    ws.conditional_formatting.add(
        f"I4:I{MAX_ENGINE_ROWS}",
        FormulaRule(formula=['I4="Yes"'], fill=PatternFill("solid", fgColor=COLORS["green"])),
    )
    ws.conditional_formatting.add(
        f"M4:M{MAX_ENGINE_ROWS}",
        FormulaRule(formula=["M4>0"], fill=PatternFill("solid", fgColor=COLORS["sky"])),
    )
    add_table(ws, "tbl_calc_engine", f"A3:O{MAX_ENGINE_ROWS}")
    freeze_and_filter(ws, "A4", 3, 15, MAX_ENGINE_ROWS)
    autosize(
        ws,
        {
            "A": 58,
            "B": 22,
            "C": 24,
            "D": 16,
            "E": 16,
            "F": 18,
            "G": 18,
            "H": 18,
            "I": 14,
            "J": 18,
            "K": 18,
            "L": 14,
            "M": 18,
            "N": 32,
            "O": 42,
        },
    )


def build_selected_components(ws) -> None:
    style_title(ws, "Selected_Components", 8)
    headers = [
        "Bucket",
        "Component Name",
        "Pricing Basis",
        "Quantity Driver",
        "Unit Rate",
        "Multiplier",
        "Total Cost",
        "Cost Nature",
        "Calc Row",
    ]
    for col, header in enumerate(headers, start=1):
        ws.cell(3, col, header)
    style_headers(ws, 3, 1, len(headers))

    for row in range(4, MAX_SELECTED_ROWS + 4):
        rank = f"ROWS($I$4:I{row})"
        ws.cell(
            row,
            9,
            f'=IFERROR(AGGREGATE(15,6,ROW(Calc_Engine!$A$4:$A${MAX_ENGINE_ROWS})/'
            f'(Calc_Engine!$I$4:$I${MAX_ENGINE_ROWS}="Yes"),{rank}),"")',
        )
        ws.cell(row, 1, f'=IF($I{row}="","",INDEX(Calc_Engine!$B:$B,$I{row}))')
        ws.cell(row, 2, f'=IF($I{row}="","",INDEX(Calc_Engine!$A:$A,$I{row}))')
        ws.cell(row, 3, f'=IF($I{row}="","",INDEX(Calc_Engine!$C:$C,$I{row}))')
        ws.cell(row, 4, f'=IF($I{row}="","",INDEX(Calc_Engine!$N:$N,$I{row}))')
        ws.cell(row, 5, f'=IF($I{row}="","",INDEX(Calc_Engine!$K:$K,$I{row}))')
        ws.cell(row, 6, f'=IF($I{row}="","",INDEX(Calc_Engine!$L:$L,$I{row}))')
        ws.cell(row, 7, f'=IF($I{row}="","",INDEX(Calc_Engine!$M:$M,$I{row}))')
        ws.cell(row, 8, f'=IF($I{row}="","",INDEX(Calc_Engine!$E:$E,$I{row}))')
        ws.cell(row, 5).number_format = CURRENCY_FORMAT
        ws.cell(row, 6).number_format = MULTIPLIER_FORMAT
        ws.cell(row, 7).number_format = CURRENCY_FORMAT

    style_range_borders(ws, 3, MAX_SELECTED_ROWS + 3, 1, 9)
    ws.column_dimensions["I"].hidden = True
    add_table(ws, "tbl_selected_components", f"A3:I{MAX_SELECTED_ROWS + 3}")
    freeze_and_filter(ws, "A4", 3, 8, MAX_SELECTED_ROWS + 3)
    autosize(ws, {"A": 22, "B": 58, "C": 24, "D": 34, "E": 18, "F": 14, "G": 18, "H": 16})


def build_summary(ws) -> None:
    style_title(ws, "Summary", 8)
    summary_rows = [
        ("Selected Project Type", "=Inputs!$B$4"),
        ("Setup Total", '=SUMIF(Selected_Components!$A:$A,"Setup",Selected_Components!$G:$G)'),
        (
            "Hard External Costs Total",
            '=SUMIF(Selected_Components!$A:$A,"Hard External Costs",Selected_Components!$G:$G)',
        ),
        ("Conduct Total", '=SUMIF(Selected_Components!$A:$A,"Conduct",Selected_Components!$G:$G)'),
        (
            "Pass Through Cost Total",
            '=SUMIF(Selected_Components!$A:$A,"Pass Through Cost",Selected_Components!$G:$G)',
        ),
        ("Internal Total", '=SUMIF(Selected_Components!$H:$H,"Internal",Selected_Components!$G:$G)'),
        ("External Total", '=SUMIF(Selected_Components!$H:$H,"External",Selected_Components!$G:$G)'),
        (
            "Data Cost Total",
            '=SUMIF(Selected_Components!$B:$B,"*Data Cost*",Selected_Components!$G:$G)',
        ),
        ("Grand Total", "=SUM(B4:B7)"),
    ]
    for row, (label, formula) in enumerate(summary_rows, start=3):
        ws.cell(row, 1, label)
        ws.cell(row, 2, formula)
        ws.cell(row, 1).font = Font(bold=True)
        ws.cell(row, 2).fill = PatternFill("solid", fgColor=COLORS["sky"])
        if row >= 4:
            ws.cell(row, 2).number_format = CURRENCY_FORMAT
    ws["B11"].font = Font(bold=True, size=12)
    ws["B11"].fill = PatternFill("solid", fgColor=COLORS["green"])
    style_range_borders(ws, 3, 11, 1, 2)

    headers = [
        "Bucket",
        "Component Name",
        "Pricing Basis",
        "Quantity Driver",
        "Unit Rate",
        "Multiplier",
        "Total Cost",
        "Cost Nature",
    ]
    for col, header in enumerate(headers, start=1):
        ws.cell(12, col, header)
    style_headers(ws, 12, 1, len(headers))

    for row in range(13, MAX_SELECTED_ROWS + 13):
        source_row = row - 9
        for col in range(1, 9):
            ws.cell(row, col, f'=IF(Selected_Components!{get_column_letter(col)}{source_row}="","",Selected_Components!{get_column_letter(col)}{source_row})')
        ws.cell(row, 5).number_format = CURRENCY_FORMAT
        ws.cell(row, 6).number_format = MULTIPLIER_FORMAT
        ws.cell(row, 7).number_format = CURRENCY_FORMAT

    style_range_borders(ws, 12, MAX_SELECTED_ROWS + 12, 1, 8)
    add_table(ws, "tbl_summary_components", f"A12:H{MAX_SELECTED_ROWS + 12}")
    freeze_and_filter(ws, "A13", 12, 8, MAX_SELECTED_ROWS + 12)
    autosize(ws, {"A": 22, "B": 58, "C": 24, "D": 34, "E": 18, "F": 14, "G": 18, "H": 16})


def build_dashboard(ws) -> None:
    style_title(ws, "Dashboard", 10)

    ws["A3"] = "Project Type"
    ws["B3"] = "=Summary!$B$3"
    ws["D3"] = "Grand Total"
    ws["E3"] = "=Summary!$B$11"
    ws["E3"].number_format = CURRENCY_FORMAT
    ws["G3"] = "PTC Component"
    ws["H3"] = "=Summary!$B$7"
    ws["H3"].number_format = CURRENCY_FORMAT
    ws["I3"] = "Data Cost"
    ws["J3"] = "=Summary!$B$10"
    ws["J3"].number_format = CURRENCY_FORMAT

    for cell in ["A3", "D3", "G3", "I3"]:
        ws[cell].font = Font(color=COLORS["white"], bold=True)
        ws[cell].fill = PatternFill("solid", fgColor=COLORS["blue"])
        ws[cell].alignment = Alignment(horizontal="center")
    for cell in ["B3", "E3", "H3", "J3"]:
        ws[cell].font = Font(bold=True, size=12)
        ws[cell].fill = PatternFill("solid", fgColor=COLORS["green"])
        ws[cell].alignment = Alignment(horizontal="center")
    style_range_borders(ws, 3, 3, 1, 10)

    ws["A7"] = "Bucket"
    ws["B7"] = "Cost"
    rows = [
        ("Setup", "=Summary!$B$4"),
        ("Hard External Costs", "=Summary!$B$5"),
        ("Conduct", "=Summary!$B$6"),
        ("Pass Through Cost", "=Summary!$B$7"),
    ]
    for row, (label, formula) in enumerate(rows, start=8):
        ws.cell(row, 1, label)
        ws.cell(row, 2, formula)
        ws.cell(row, 2).number_format = CURRENCY_FORMAT
    style_headers(ws, 7, 1, 2)
    style_range_borders(ws, 7, 11, 1, 2)

    ws["D7"] = "Cost Nature"
    ws["E7"] = "Cost"
    nature_rows = [("Internal", "=Summary!$B$8"), ("External", "=Summary!$B$9")]
    for row, (label, formula) in enumerate(nature_rows, start=8):
        ws.cell(row, 4, label)
        ws.cell(row, 5, formula)
        ws.cell(row, 5).number_format = CURRENCY_FORMAT
    style_headers(ws, 7, 4, 5)
    style_range_borders(ws, 7, 9, 4, 5)

    ws["A23"] = "Component"
    ws["B23"] = "Total Cost"
    style_headers(ws, 23, 1, 2)
    for row in range(24, 54):
        source_row = row - 11
        ws.cell(row, 1, f'=IF(Summary!$B{source_row}="","",Summary!$B{source_row})')
        ws.cell(row, 2, f'=IF(Summary!$G{source_row}="","",Summary!$G{source_row})')
        ws.cell(row, 2).number_format = CURRENCY_FORMAT
    style_range_borders(ws, 23, 53, 1, 2)

    bucket_chart = BarChart()
    bucket_chart.type = "col"
    bucket_chart.style = 10
    bucket_chart.title = "Cost by Bucket"
    bucket_chart.y_axis.title = "Cost"
    bucket_chart.x_axis.title = "Bucket"
    bucket_chart.add_data(Reference(ws, min_col=2, min_row=7, max_row=11), titles_from_data=True)
    bucket_chart.set_categories(Reference(ws, min_col=1, min_row=8, max_row=11))
    bucket_chart.height = 7
    bucket_chart.width = 13
    ws.add_chart(bucket_chart, "G7")

    split_chart = PieChart()
    split_chart.title = "Internal vs External Cost Split"
    split_chart.add_data(Reference(ws, min_col=5, min_row=7, max_row=9), titles_from_data=True)
    split_chart.set_categories(Reference(ws, min_col=4, min_row=8, max_row=9))
    split_chart.height = 7
    split_chart.width = 11
    ws.add_chart(split_chart, "G22")

    component_chart = BarChart()
    component_chart.type = "bar"
    component_chart.style = 11
    component_chart.title = "Component-Level Cost"
    component_chart.x_axis.title = "Cost"
    component_chart.y_axis.title = "Component"
    component_chart.add_data(Reference(ws, min_col=2, min_row=23, max_row=53), titles_from_data=True)
    component_chart.set_categories(Reference(ws, min_col=1, min_row=24, max_row=53))
    component_chart.height = 13
    component_chart.width = 18
    ws.add_chart(component_chart, "G37")

    autosize(ws, {"A": 42, "B": 18, "C": 4, "D": 20, "E": 18, "F": 4, "G": 18, "H": 18, "I": 18, "J": 18})


def polish_workbook(wb: Workbook) -> None:
    for ws in wb.worksheets:
        ws.sheet_view.showGridLines = False
        for row in ws.iter_rows():
            for cell in row:
                cell.alignment = Alignment(
                    horizontal=cell.alignment.horizontal or "left",
                    vertical=cell.alignment.vertical or "top",
                    wrap_text=cell.alignment.wrap_text,
                )

    for ws_name in ["Rate_Card", "Calc_Engine", "Selected_Components", "Summary", "Dashboard"]:
        ws = wb[ws_name]
        for row in ws.iter_rows():
            for cell in row:
                if cell.number_format == CURRENCY_FORMAT:
                    cell.alignment = Alignment(horizontal="right", vertical="top", wrap_text=True)

    wb.calculation.calcMode = "auto"
    wb.calculation.fullCalcOnLoad = True
    wb.calculation.forceFullCalc = True


def build_workbook() -> Workbook:
    wb = Workbook()
    default_ws = wb.active
    wb.remove(default_ws)
    for sheet_name in SHEETS:
        wb.create_sheet(sheet_name)

    build_inputs(wb["Inputs"])
    build_project_type_master(wb["Project_Type_Master"])
    build_component_master(wb["Component_Master"])
    build_rate_card(wb["Rate_Card"])
    build_assumptions(wb["Assumptions"])
    build_calc_engine(wb["Calc_Engine"])
    build_selected_components(wb["Selected_Components"])
    build_summary(wb["Summary"])
    build_dashboard(wb["Dashboard"])
    polish_workbook(wb)
    return wb


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    wb = build_workbook()
    wb.save(OUTPUT_FILE)
    print(f"Created: {OUTPUT_FILE}")


if __name__ == "__main__":
    main()
