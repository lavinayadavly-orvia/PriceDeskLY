#!/usr/bin/env python3
"""Create a Sponsor-facing hospital program commercial cost model.

The workbook keeps assumptions, role rates, activity rows, quote outputs, and
management summary separate. Totals are Excel formulas, not Python totals.
"""

from __future__ import annotations

from copy import copy
from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.table import Table, TableStyleInfo
from openpyxl.workbook.defined_name import DefinedName


OUTPUT_FILE = Path(__file__).resolve().parent / "Sponsor_Hospital_Program_Commercial_Cost_Model.xlsx"

SHEETS = ["Controls", "Role Rates", "Activity Matrix", "Sponsor Quote", "Summary"]

BLUE = "1F4E78"
DARK_BLUE = "17365D"
LIGHT_BLUE = "D9EAF7"
PALE_BLUE = "EDF4FA"
GREY = "F2F5F7"
LIGHT_GREEN = "E2F0D9"
WHITE = "FFFFFF"
TEXT = "1F2933"
BORDER = "D9E2F3"
TOTAL_FILL = "DDEBF7"
SECTION_FILL = "EAF2F8"

THIN = Side(style="thin", color=BORDER)
MEDIUM_BLUE = Side(style="medium", color=BLUE)
INR_FORMAT = '"₹"#,##,##0'
INR_LAKH_FORMAT = '"₹"#,##,##0.0,," Cr";"₹"#,##,##0.0,," Cr";"₹"0'
PCT_FORMAT = "0%"
HOUR_FORMAT = "#,##0.0"


def add_defined_name(wb: Workbook, name: str, sheet: str, cell: str) -> None:
    wb.defined_names.add(DefinedName(name, attr_text=f"'{sheet}'!${cell[0]}${cell[1:]}"))


def style_title(ws, title: str, subtitle: str, end_col: int) -> None:
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=end_col)
    ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=end_col)
    ws["A1"] = title
    ws["A2"] = subtitle
    ws["A1"].font = Font(color=WHITE, bold=True, size=16)
    ws["A2"].font = Font(color=WHITE, italic=True, size=10)
    ws["A1"].fill = PatternFill("solid", fgColor=DARK_BLUE)
    ws["A2"].fill = PatternFill("solid", fgColor=DARK_BLUE)
    ws["A1"].alignment = Alignment(vertical="center")
    ws["A2"].alignment = Alignment(vertical="center")
    ws.row_dimensions[1].height = 26
    ws.row_dimensions[2].height = 20


def style_headers(ws, row: int, start_col: int, end_col: int) -> None:
    for col in range(start_col, end_col + 1):
        cell = ws.cell(row, col)
        cell.font = Font(color=WHITE, bold=True)
        cell.fill = PatternFill("solid", fgColor=BLUE)
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = Border(top=MEDIUM_BLUE, bottom=MEDIUM_BLUE)


def style_section_row(ws, row: int, start_col: int, end_col: int, fill: str = SECTION_FILL) -> None:
    for col in range(start_col, end_col + 1):
        cell = ws.cell(row, col)
        cell.fill = PatternFill("solid", fgColor=fill)
        cell.font = Font(bold=True, color=TEXT)
        cell.border = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)


def add_borders(ws, min_row: int, max_row: int, min_col: int, max_col: int) -> None:
    for row in ws.iter_rows(min_row=min_row, max_row=max_row, min_col=min_col, max_col=max_col):
        for cell in row:
            cell.border = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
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


def set_widths(ws, widths: dict[str, float]) -> None:
    for col, width in widths.items():
        ws.column_dimensions[col].width = width


def add_decimal_validation(ws, cell_range: str, minimum: float = 0) -> None:
    dv = DataValidation(type="decimal", operator="greaterThanOrEqual", formula1=str(minimum), allow_blank=False)
    dv.errorTitle = "Invalid input"
    dv.error = "Enter a numeric value greater than or equal to zero."
    ws.add_data_validation(dv)
    dv.add(cell_range)


def build_controls(wb: Workbook) -> None:
    ws = wb["Controls"]
    style_title(
        ws,
        "Sponsor-Facing Hospital Program | Controls",
        "Editable assumptions. All commercial values are illustrative and configurable.",
        5,
    )

    ws["A4"] = "Editable Inputs"
    ws.merge_cells("A4:E4")
    style_section_row(ws, 4, 1, 5)
    headers = ["Input", "Value", "Unit / Format", "Named Reference", "Notes"]
    for col, header in enumerate(headers, 1):
        ws.cell(5, col, header)
    style_headers(ws, 5, 1, 5)

    inputs = [
        ("Number of hospitals", 20, "count", "num_hospitals", "Used to scale implementation, execution, cloud/storage, and hospital economics."),
        ("Number of HCP level reports per year", 20, "reports", "hcp_reports_per_year", "Used for HCP level report effort."),
        ("HCP report frequency", "Every 6 months", "text", "hcp_report_frequency", "Narrative reporting frequency for quote and summary."),
        ("Pre-onboarding CRF development touchpoints per hospital", 2, "touchpoints", "crf_touchpoints_per_hospital", "Touchpoints before hospital onboarding."),
        ("Hours per CRF touchpoint", 2, "hours", "hours_per_crf_touchpoint", "Meeting duration per CRF touchpoint."),
        ("Monthly doctor connects per hospital per year", 24, "connects", "monthly_connects_per_hospital_year", "Represents 2 monthly connects per hospital across the year."),
        ("Avg hours per monthly connect", 1.5, "hours", "hours_per_monthly_connect", "Average hours per monthly doctor connect."),
        ("Avg team hours per completed onboarding touchpoint", 5.5, "hours", "team_hours_per_completed_touchpoint", "Team effort per completed hospital onboarding touchpoint."),
        ("Avg leadership hours per hospital management meeting", 5.5, "hours", "leadership_hours_per_hospital_meeting", "Leadership effort by hospital management meeting."),
        ("Tax rate", 0.18, "%", "tax_rate", "Applied separately after before-tax totals."),
        ("Commercial markup", 0.30, "%", "commercial_markup", "Commercial markup / margin applied in Activity Matrix."),
        ("Contingency", 0.05, "%", "contingency_rate", "Contingency applied separately after markup."),
        ("Annual platform fee", 600000, "INR", "annual_platform_fee", "Editable fixed annual software licensing and maintenance fee."),
        ("Cloud / storage fee per hospital", 15000, "INR / hospital", "cloud_storage_fee_per_hospital", "Editable annual variable cloud and storage fee driver."),
        ("Pass Through Cost markup", 0.00, "%", "pass_through_cost_markup", "Default markup on Pass Through Cost is 0%."),
        ("Pass Through Cost contingency", 0.00, "%", "pass_through_cost_contingency", "Default contingency on Pass Through Cost is 0%."),
        ("Pass Through Cost billable records / patients", 0, "records", "ptc_billable_records", "Editable record or patient count for Data Cost assumptions."),
        ("Data Cost per record / patient", 3000, "INR / record", "ptc_data_cost_per_record", "Pass Through Cost Data Cost assumption."),
        ("Site Overheads per hospital", 25000, "INR / hospital", "ptc_site_overheads_per_hospital", "Pass Through Cost site overhead assumption."),
        ("Doc Hon per hospital", 30000, "INR / hospital", "ptc_doc_hon_per_hospital", "Pass Through Cost doctor honorarium assumption."),
        ("Site Support per hospital", 20000, "INR / hospital", "ptc_site_support_per_hospital", "Pass Through Cost site support assumption."),
        ("Printing & Stationary per hospital", 5000, "INR / hospital", "ptc_printing_stationary_per_hospital", "Pass Through Cost printing and stationary assumption."),
        ("Number of onsite visits per hospital in Year 1", 2, "visits", "ptc_onsite_visits_per_hospital_year1", "Used for Travel and Logistics."),
        ("Travel and Logistics per onsite visit", 18000, "INR / visit", "ptc_travel_logistics_per_onsite_visit", "Pass Through Cost travel and logistics assumption."),
        ("EC Fee per hospital", 35000, "INR / hospital", "ptc_ec_fee_per_hospital", "Pass Through Cost ethics committee fee assumption."),
    ]

    for idx, (label, value, unit, ref, note) in enumerate(inputs, start=6):
        ws.cell(idx, 1, label)
        ws.cell(idx, 2, value)
        ws.cell(idx, 3, unit)
        ws.cell(idx, 4, ref)
        ws.cell(idx, 5, note)
        ws.cell(idx, 2).fill = PatternFill("solid", fgColor=LIGHT_GREEN)
        if unit == "%":
            ws.cell(idx, 2).number_format = PCT_FORMAT
        elif "INR" in unit:
            ws.cell(idx, 2).number_format = INR_FORMAT
        elif unit == "hours":
            ws.cell(idx, 2).number_format = HOUR_FORMAT
        add_defined_name(wb, ref, "Controls", f"B{idx}")

    last_input_row = 5 + len(inputs)
    add_decimal_validation(ws, f"B6:B{last_input_row}", 0)

    start = last_input_row + 3
    ws.cell(start, 1, "Named Assumptions")
    ws.merge_cells(start_row=start, start_column=1, end_row=start, end_column=5)
    style_section_row(ws, start, 1, 5)
    assumptions = [
        "One-time setup activities happen in Year 1",
        "Implementation and execution scales by hospital count",
        "Recurring fees apply from Year 1 unless explicitly one-time",
        "Year 2 onwards excludes one-time setup",
        "Pass Through Cost items are reimbursable commercial components and are shown separately from professional service fees.",
    ]
    for row, assumption in enumerate(assumptions, start=start + 1):
        ws.cell(row, 1, assumption)
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=5)
        ws.cell(row, 1).fill = PatternFill("solid", fgColor=PALE_BLUE)

    disclaimer_row = start + len(assumptions) + 3
    ws.cell(disclaimer_row, 1, "Disclaimer")
    ws.merge_cells(start_row=disclaimer_row, start_column=1, end_row=disclaimer_row, end_column=5)
    style_section_row(ws, disclaimer_row, 1, 5, fill=TOTAL_FILL)
    ws.cell(
        disclaimer_row + 1,
        1,
        "All values are illustrative and configurable. Final commercial terms are subject to confirmed scope, hospital count, reporting complexity, contracting structure, and implementation approach.",
    )
    ws.merge_cells(start_row=disclaimer_row + 1, start_column=1, end_row=disclaimer_row + 2, end_column=5)
    ws.cell(disclaimer_row + 1, 1).alignment = Alignment(wrap_text=True, vertical="top")

    add_borders(ws, 5, disclaimer_row + 2, 1, 5)
    add_table(ws, "tbl_controls", f"A5:E{last_input_row}")
    set_widths(ws, {"A": 48, "B": 18, "C": 22, "D": 34, "E": 78})
    ws.freeze_panes = "A6"


def build_role_rates(wb: Workbook) -> None:
    ws = wb["Role Rates"]
    style_title(ws, "Role Rates", "Editable role and cost-driver rates. Daily rates are formula-driven.", 4)

    headers = ["Role", "Hourly Rate (INR)", "Daily Rate (INR)", "Notes"]
    for col, header in enumerate(headers, 1):
        ws.cell(4, col, header)
    style_headers(ws, 4, 1, 4)

    roles = [
        ("Medical Lead", 4500, "Senior medical strategy, review, and governance."),
        ("Medical SME", 3200, "Medical subject matter input and hospital-facing content support."),
        ("Tech Support FTE", 1800, "Platform support, issue triage, and walkthrough assistance."),
        ("Data Management & Privacy SME", 3000, "Data management, privacy controls, and data flow oversight."),
        ("Clinical Operations SME", 2600, "Hospital operations workflow, onboarding, and execution planning."),
        ("Legal SME", 4000, "Contracting, legal coordination, and hospital documentation support."),
        ("Finance FTE", 2200, "Finance coordination, billing support, and commercial governance."),
        ("Project Lead", 3800, "Program leadership and Sponsor governance."),
        ("Project Manager", 2400, "Day-to-day project management and coordination."),
        ("Dashboard Developer", 2800, "Dashboard design and development."),
        ("Data Engineer", 3000, "Data pipelines, data processing, and platform integration."),
        ("BI Developer", 2700, "BI development, reporting, and dashboard build."),
        ("QA / QC Reviewer", 2100, "Quality checks, validation, and review."),
        ("Product / Platform Lead", 4200, "Platform architecture and product oversight."),
        ("Intelligence Engine / Analytics Lead", 4300, "Analytics engine, insight logic, and advanced analysis."),
        ("Software Licensing and Maintenance", 600000, "Non-labor annual platform fee driver; editable."),
        ("Cloud and Storage Fee", 15000, "Non-labor annual cloud/storage unit rate per hospital; editable."),
    ]

    for row, (role, hourly, notes) in enumerate(roles, start=5):
        ws.cell(row, 1, role)
        ws.cell(row, 2, hourly)
        ws.cell(row, 3, f"=B{row}*8")
        ws.cell(row, 4, notes)
        ws.cell(row, 2).fill = PatternFill("solid", fgColor=LIGHT_GREEN)
        ws.cell(row, 2).number_format = INR_FORMAT
        ws.cell(row, 3).number_format = INR_FORMAT

    last_row = 4 + len(roles)
    add_decimal_validation(ws, f"B5:B{last_row}", 0)
    add_borders(ws, 4, last_row, 1, 4)
    add_table(ws, "tbl_role_rates", f"A4:D{last_row}")
    set_widths(ws, {"A": 38, "B": 20, "C": 18, "D": 68})
    ws.freeze_panes = "A5"


def role_rate_formula(row: int) -> str:
    return f'=IFERROR(VLOOKUP($E{row},\'Role Rates\'!$A:$C,2,FALSE),0)'


def add_activity_row(
    ws,
    row: int,
    bucket: str,
    year: str,
    group: str,
    sub_activity: str,
    role: str,
    unit_type: str,
    units_formula: str,
    hours_formula: str,
    notes: str,
    rate_formula: str | None = None,
) -> None:
    values = [bucket, year, group, sub_activity, role, unit_type]
    for col, value in enumerate(values, 1):
        ws.cell(row, col, value)
    ws.cell(row, 7, units_formula)
    ws.cell(row, 8, hours_formula)
    ws.cell(row, 9, f"=G{row}*H{row}")
    ws.cell(row, 10, rate_formula or role_rate_formula(row))
    ws.cell(row, 11, f"=I{row}*J{row}")
    ws.cell(row, 12, f'=IF($A{row}="Pass Through Cost",pass_through_cost_markup,commercial_markup)')
    ws.cell(row, 13, f'=IF($A{row}="Pass Through Cost",pass_through_cost_contingency,contingency_rate)')
    ws.cell(row, 14, f"=K{row}*(1+L{row})*(1+M{row})")
    ws.cell(row, 15, notes)


def build_activity_matrix(wb: Workbook) -> int:
    ws = wb["Activity Matrix"]
    style_title(ws, "Activity Matrix", "Formula-driven costing by activity, role, units, effort, markup, and contingency.", 15)

    headers = [
        "Cost Bucket",
        "Year",
        "Activity Group",
        "Sub-Activity",
        "Role",
        "Unit Type",
        "Units",
        "Hours per Unit",
        "Total Hours",
        "Hourly Rate / Rate per Unit",
        "Base Cost",
        "Markup %",
        "Contingency %",
        "Total Before Tax",
        "Notes",
    ]
    for col, header in enumerate(headers, 1):
        ws.cell(4, col, header)
    style_headers(ws, 4, 1, 15)

    rows = []

    def add(
        bucket: str,
        year: str,
        group: str,
        sub: str,
        role: str,
        unit_type: str,
        units: str | int | float,
        hours: str | int | float,
        notes: str,
        rate_formula: str | None = None,
    ) -> None:
        rows.append((bucket, year, group, sub, role, unit_type, units, hours, notes, rate_formula))

    setup = "One Time Set Up Cost"
    implementation = "Implementation and Execution"
    year2 = "Year 2 onwards"
    recurring = "Annual / Recurring"

    add(setup, "Year 1", "Design and Development Phase", "eCRF template Designing - paper format (up to 15 pages)", "Medical SME", "Fixed activity", 1, 18, "Clinical and content design effort for paper eCRF template.")
    add(setup, "Year 1", "Design and Development Phase", "eCRF template Designing - paper format (up to 15 pages)", "Clinical Operations SME", "Fixed activity", 1, 14, "Operational usability and hospital workflow input.")
    add(setup, "Year 1", "Design and Development Phase", "eCRF template Designing - paper format (up to 15 pages)", "QA / QC Reviewer", "Fixed activity", 1, 8, "Quality review before finalization.")
    add(setup, "Year 1", "Design and Development Phase", "Platform & eCRF Development - Tech (up to 15 pages)", "Product / Platform Lead", "Fixed activity", 1, 16, "Platform architecture and build governance.")
    add(setup, "Year 1", "Design and Development Phase", "Platform & eCRF Development - Tech (up to 15 pages)", "Dashboard Developer", "Fixed activity", 1, 36, "Technical configuration and front-end build.")
    add(setup, "Year 1", "Design and Development Phase", "Platform & eCRF Development - Tech (up to 15 pages)", "Tech Support FTE", "Fixed activity", 1, 18, "Build support and technical testing.")
    add(setup, "Year 1", "Design and Development Phase", "Platform & eCRF Development - Tech (up to 15 pages)", "QA / QC Reviewer", "Fixed activity", 1, 12, "Validation and release checks.")
    add(setup, "Year 1", "Design and Development Phase", "Dashboarding - Design - Excel blueprint", "BI Developer", "Fixed activity", 1, 18, "Blueprint for dashboard views and metrics.")
    add(setup, "Year 1", "Design and Development Phase", "Dashboarding - Design - Excel blueprint", "Medical Lead", "Fixed activity", 1, 8, "Medical review of metrics and hierarchy.")
    add(setup, "Year 1", "Design and Development Phase", "Dashboarding - Design - Excel blueprint", "Project Lead", "Fixed activity", 1, 6, "Sponsor alignment and governance review.")
    add(setup, "Year 1", "Design and Development Phase", "Dashboarding - Design and Development", "BI Developer", "Fixed activity", 1, 34, "BI report development and calculation checks.")
    add(setup, "Year 1", "Design and Development Phase", "Dashboarding - Design and Development", "Dashboard Developer", "Fixed activity", 1, 42, "Dashboard build and visualization work.")
    add(setup, "Year 1", "Design and Development Phase", "Dashboarding - Design and Development", "QA / QC Reviewer", "Fixed activity", 1, 14, "Dashboard QA and UAT support.")
    add(setup, "Year 1", "Design and Development Phase", "Data processing + Intelligence Engine + Dashboard Platform", "Data Engineer", "Fixed activity", 1, 48, "Data processing and pipeline setup.")
    add(setup, "Year 1", "Design and Development Phase", "Data processing + Intelligence Engine + Dashboard Platform", "Intelligence Engine / Analytics Lead", "Fixed activity", 1, 32, "Analytics logic and intelligence engine setup.")
    add(setup, "Year 1", "Design and Development Phase", "Data processing + Intelligence Engine + Dashboard Platform", "BI Developer", "Fixed activity", 1, 26, "BI layer integration.")
    add(setup, "Year 1", "Design and Development Phase", "Data processing + Intelligence Engine + Dashboard Platform", "Product / Platform Lead", "Fixed activity", 1, 18, "Platform governance and architecture oversight.")
    add(setup, "Year 1", "Design and Development Phase", "Data processing + Intelligence Engine + Dashboard Platform", "QA / QC Reviewer", "Fixed activity", 1, 16, "End-to-end QA and validation.")

    add(implementation, "Year 1", "Hospital Onboarding and Centre Management", "Engagement effort per hospital", "Project Manager", "Hospital", "=num_hospitals", "=team_hours_per_completed_touchpoint", "Engagement and coordination effort per completed hospital onboarding touchpoint.")
    add(implementation, "Year 1", "Hospital Onboarding and Centre Management", "Medical FTE", "Medical SME", "Hospital", "=num_hospitals", 4, "Medical support during onboarding and centre readiness.")
    add(implementation, "Year 1", "Hospital Onboarding and Centre Management", "Tech Support FTE", "Tech Support FTE", "Hospital", "=num_hospitals", 5, "Technical walkthrough and platform enablement.")
    add(implementation, "Year 1", "Hospital Onboarding and Centre Management", "Data Management & Privacy SME", "Data Management & Privacy SME", "Hospital", "=num_hospitals", 3.5, "Data privacy, data access, and data management setup support.")
    add(implementation, "Year 1", "Hospital Onboarding and Centre Management", "Clinical Operations SME", "Clinical Operations SME", "Hospital", "=num_hospitals", 4, "Hospital workflow and execution support.")
    add(implementation, "Year 1", "Hospital Onboarding and Centre Management", "Legal SME", "Legal SME", "Hospital", "=num_hospitals", 2.5, "Legal coordination for hospital documentation.")
    add(implementation, "Year 1", "Hospital Onboarding and Centre Management", "Finance FTE", "Finance FTE", "Hospital", "=num_hospitals", 2, "Finance coordination and commercial governance.")
    add(implementation, "Year 1", "Hospital Onboarding and Centre Management", "Project Lead", "Project Lead", "Hospital", "=num_hospitals", 3, "Program governance and Sponsor escalation support.")
    add(implementation, "Year 1", "Hospital Onboarding and Centre Management", "2 Project Managers", "Project Manager", "Hospital", "=num_hospitals*2", 4, "Two project managers supporting onboarding coverage.")
    add(implementation, "Year 1", "Hospital Onboarding and Centre Management", "Project Management support", "Project Manager", "Hospital", "=num_hospitals", 3, "Additional coordination and reporting support.")
    add(implementation, "Year 1", "Hospital Onboarding and Centre Management", "Leadership time for hospital management meetings", "Project Lead", "Hospital meeting", "=num_hospitals", "=leadership_hours_per_hospital_meeting", "Leadership meetings with hospital management stakeholders.")
    add(implementation, "Year 1", "Hospital Onboarding and Centre Management", "Pre-Onboarding activities: CRF Development", "Medical SME", "CRF touchpoint", "=num_hospitals*crf_touchpoints_per_hospital", "=hours_per_crf_touchpoint", "CRF development discussion and medical alignment.")
    add(implementation, "Year 1", "Hospital Onboarding and Centre Management", "Pre-Onboarding activities: CRF Development", "Clinical Operations SME", "CRF touchpoint", "=num_hospitals*crf_touchpoints_per_hospital", "=hours_per_crf_touchpoint", "Operational CRF development and hospital process alignment.")
    add(implementation, "Year 1", "Hospital Onboarding and Centre Management", "Pre-Onboarding activities: CRF Development", "Project Manager", "CRF touchpoint", "=num_hospitals*crf_touchpoints_per_hospital", 1, "Coordination and follow-up for CRF development touchpoints.")

    add(year2, "Year 2 onwards", "Per year cost", "2 monthly connects with doctors to ensure tool walkthrough, query resolution, and data extraction", "Medical SME", "Doctor connect", "=num_hospitals*monthly_connects_per_hospital_year", "=hours_per_monthly_connect*0.35", "Medical discussion support for doctor connects.")
    add(year2, "Year 2 onwards", "Per year cost", "2 monthly connects with doctors to ensure tool walkthrough, query resolution, and data extraction", "Tech Support FTE", "Doctor connect", "=num_hospitals*monthly_connects_per_hospital_year", "=hours_per_monthly_connect*0.30", "Tool walkthrough and query support.")
    add(year2, "Year 2 onwards", "Per year cost", "2 monthly connects with doctors to ensure tool walkthrough, query resolution, and data extraction", "Project Manager", "Doctor connect", "=num_hospitals*monthly_connects_per_hospital_year", "=hours_per_monthly_connect*0.20", "Coordination and meeting tracking.")
    add(year2, "Year 2 onwards", "Per year cost", "2 monthly connects with doctors to ensure tool walkthrough, query resolution, and data extraction", "Data Management & Privacy SME", "Doctor connect", "=num_hospitals*monthly_connects_per_hospital_year", "=hours_per_monthly_connect*0.15", "Data extraction and privacy query support.")

    add(recurring, "Annual", "Software Licensing and Maintenance", "Software Licensing and Maintenance", "Software Licensing and Maintenance", "Annual platform fee", 1, 1, "Cloud and Storage Fee - unit based pricing. Fixed annual platform fee.")
    add(recurring, "Annual", "Software Licensing and Maintenance", "Cloud and Storage Fee", "Cloud and Storage Fee", "Hospital", "=num_hospitals", 1, "Cloud and Storage Fee - unit based pricing. Variable annual component scales with hospital count.")
    annual_report_note = (
        "A comprehensive annual report will be developed for the Sponsor team, covering all hospitals in a predefined format. "
        "This report will go beyond standard data visualization to deliver deeper insights, contextual analysis, and an overall program assessment. "
        "As part of the engagement, the Sponsor team will have continuous access to the live dashboard, enabling real-time tracking of key performance indicators (KPIs). "
        "This ensures transparency, agility, and effective monitoring across all stages of the program."
    )
    add(recurring, "Annual", "Analytics and Report Generation", "Annual Analysis Report - 1 per year", "Intelligence Engine / Analytics Lead", "Annual report", 1, 34, annual_report_note)
    add(recurring, "Annual", "Analytics and Report Generation", "Annual Analysis Report - 1 per year", "Medical Lead", "Annual report", 1, 16, annual_report_note)
    add(recurring, "Annual", "Analytics and Report Generation", "Annual Analysis Report - 1 per year", "BI Developer", "Annual report", 1, 24, annual_report_note)
    add(recurring, "Annual", "Analytics and Report Generation", "Annual Analysis Report - 1 per year", "QA / QC Reviewer", "Annual report", 1, 12, annual_report_note)
    add(recurring, "Annual", "HCP Level report", "HCP Level report", "BI Developer", "HCP report", "=hcp_reports_per_year", 3, "This will be shared every 6 months. Assuming 20 reports in a year.")
    add(recurring, "Annual", "HCP Level report", "HCP Level report", "Medical SME", "HCP report", "=hcp_reports_per_year", 1.5, "This will be shared every 6 months. Assuming 20 reports in a year.")
    add(recurring, "Annual", "HCP Level report", "HCP Level report", "QA / QC Reviewer", "HCP report", "=hcp_reports_per_year", 1, "This will be shared every 6 months. Assuming 20 reports in a year.")

    pass_through = "Pass Through Cost"
    add(pass_through, "Year 1", "Pass Through Cost Component", "Data Cost", "Pass Through Cost", "Record / Patient", "=ptc_billable_records", 1, "Data Cost item; billable record count is editable in Controls.", "=ptc_data_cost_per_record")
    add(pass_through, "Year 1", "Pass Through Cost Component", "Site Overheads", "Pass Through Cost", "Hospital", "=num_hospitals", 1, "Reimbursable site-level overheads.", "=ptc_site_overheads_per_hospital")
    add(pass_through, "Year 1", "Pass Through Cost Component", "Doc Hon", "Pass Through Cost", "Hospital", "=num_hospitals", 1, "Doctor honorarium pass-through assumption.", "=ptc_doc_hon_per_hospital")
    add(pass_through, "Year 1", "Pass Through Cost Component", "Site Support", "Pass Through Cost", "Hospital", "=num_hospitals", 1, "Site support pass-through assumption.", "=ptc_site_support_per_hospital")
    add(pass_through, "Year 1", "Pass Through Cost Component", "Printing & Stationary", "Pass Through Cost", "Hospital", "=num_hospitals", 1, "Printing and stationary pass-through assumption.", "=ptc_printing_stationary_per_hospital")
    add(pass_through, "Year 1", "Pass Through Cost Component", "Travel and Logistics", "Pass Through Cost", "Hospital visit", "=num_hospitals*ptc_onsite_visits_per_hospital_year1", 1, "Units equal hospitals multiplied by onsite visits per hospital in Year 1.", "=ptc_travel_logistics_per_onsite_visit")
    add(pass_through, "Year 1", "Pass Through Cost Component", "EC Fee", "Pass Through Cost", "Hospital", "=num_hospitals", 1, "Ethics committee fee assumption.", "=ptc_ec_fee_per_hospital")

    for row_idx, row_data in enumerate(rows, start=5):
        add_activity_row(ws, row_idx, *row_data)

    last_data_row = 4 + len(rows)
    for row in range(5, last_data_row + 1):
        for col in [7, 8, 9]:
            ws.cell(row, col).number_format = HOUR_FORMAT
        for col in [10, 11, 14]:
            ws.cell(row, col).number_format = INR_FORMAT
        for col in [12, 13]:
            ws.cell(row, col).number_format = PCT_FORMAT
        ws.row_dimensions[row].height = 34

    total_start = last_data_row + 3
    totals = [
        ("Total Cost (A) Before Taxes", f'=SUMIFS($N$5:$N${last_data_row},$A$5:$A${last_data_row},"One Time Set Up Cost")'),
        ("Total Cost (B) Before Taxes", f'=SUMIFS($N$5:$N${last_data_row},$A$5:$A${last_data_row},"Implementation and Execution")'),
        ("Total Cost (C) Before Taxes", f'=SUMIFS($N$5:$N${last_data_row},$A$5:$A${last_data_row},"Annual / Recurring")'),
        (
            "Total Cost (D) Before Taxes - Pass Through Cost Year 1",
            f'=SUMIFS($N$5:$N${last_data_row},$A$5:$A${last_data_row},"Pass Through Cost",$B$5:$B${last_data_row},"Year 1")'
            f'+SUMIFS($N$5:$N${last_data_row},$A$5:$A${last_data_row},"Pass Through Cost",$B$5:$B${last_data_row},"Annual / Recurring")',
        ),
        ("Total Year 1 Before Taxes", f"=B{total_start}+B{total_start+1}+B{total_start+2}+B{total_start+3}"),
        ("Tax Amount for Year 1", f"=B{total_start+4}*tax_rate"),
        ("Total Year 1 Including Tax", f"=B{total_start+4}+B{total_start+5}"),
        ("Year 2 Onwards Professional Fee Before Taxes", f'=SUMIFS($N$5:$N${last_data_row},$A$5:$A${last_data_row},"Annual / Recurring")+SUMIFS($N$5:$N${last_data_row},$A$5:$A${last_data_row},"Year 2 onwards")'),
        (
            "Year 2 Onwards Pass Through Cost Before Taxes",
            f'=SUMIFS($N$5:$N${last_data_row},$A$5:$A${last_data_row},"Pass Through Cost",$B$5:$B${last_data_row},"Year 2 onwards")'
            f'+SUMIFS($N$5:$N${last_data_row},$A$5:$A${last_data_row},"Pass Through Cost",$B$5:$B${last_data_row},"Annual / Recurring")',
        ),
        ("Year 2 Onwards Total Before Taxes", f"=B{total_start+7}+B{total_start+8}"),
        ("Year 2 Onwards Tax", f"=B{total_start+9}*tax_rate"),
        ("Year 2 Onwards Including Tax", f"=B{total_start+9}+B{total_start+10}"),
    ]
    for idx, (label, formula) in enumerate(totals, start=total_start):
        ws.cell(idx, 1, label)
        ws.cell(idx, 2, formula)
        ws.cell(idx, 2).number_format = INR_FORMAT
        style_section_row(ws, idx, 1, 2, fill=TOTAL_FILL if "Total" in label or "Year" in label else PALE_BLUE)

    add_borders(ws, 4, last_data_row, 1, 15)
    add_table(ws, "tbl_activity_matrix", f"A4:O{last_data_row}")
    set_widths(
        ws,
        {
            "A": 26,
            "B": 16,
            "C": 32,
            "D": 48,
            "E": 30,
            "F": 22,
            "G": 16,
            "H": 16,
            "I": 16,
            "J": 16,
            "K": 16,
            "L": 13,
            "M": 14,
            "N": 18,
            "O": 80,
        },
    )
    ws.freeze_panes = "A5"
    ws.auto_filter.ref = f"A4:O{last_data_row}"
    return last_data_row


def build_sponsor_quote(wb: Workbook, last_data_row: int) -> None:
    ws = wb["Sponsor Quote"]
    style_title(ws, "Sponsor Quote", "Sponsor-facing commercial summary. Values exclude tax unless explicitly stated.", 6)
    ws.sheet_view.showGridLines = False

    row = 4

    def section(title: str) -> None:
        nonlocal row
        ws.cell(row, 1, title)
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=6)
        style_section_row(ws, row, 1, 6, fill=DARK_BLUE)
        ws.cell(row, 1).font = Font(color=WHITE, bold=True)
        row += 1

    def line(label: str, formula: str | None = None, note: str | None = None, bold: bool = False) -> None:
        nonlocal row
        ws.cell(row, 1, label)
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=4)
        if formula is not None:
            ws.cell(row, 5, formula)
            ws.cell(row, 5).number_format = INR_FORMAT
        if note:
            ws.cell(row, 6, note)
        if bold:
            style_section_row(ws, row, 1, 6, fill=TOTAL_FILL)
        row += 1

    setup_items = [
        "eCRF template Designing - paper format (up to 15 pages)",
        "Platform & eCRF Development - Tech (up to 15 pages)",
        "Dashboarding - Design - Excel blueprint",
        "Dashboarding - Design and Development",
        "Data processing + Intelligence Engine + Dashboard Platform",
    ]

    section("1. One Time Set Up Cost")
    line("Design And Development Phase")
    for item in setup_items:
        line(item, f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$D$5:$D${last_data_row},"{item}")')
    line("Total before tax", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"One Time Set Up Cost")', bold=True)
    row += 1

    section("2. Implementation and Execution | Year 1")
    line("Hospital Onboarding and Centre Management", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$C$5:$C${last_data_row},"Hospital Onboarding and Centre Management",\'Activity Matrix\'!$A$5:$A${last_data_row},"Implementation and Execution")')
    line("Pre-Onboarding activities: CRF Development", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$D$5:$D${last_data_row},"Pre-Onboarding activities: CRF Development")')
    line("Per hospital commercial value", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Implementation and Execution")/num_hospitals')
    line("Total for selected hospital count", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Implementation and Execution")', bold=True)
    row += 1

    section("3. Year 2 onwards")
    line("Per year cost")
    line("Monthly connects with doctors", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Year 2 onwards")')
    line("Total annual amount", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Year 2 onwards")', bold=True)
    row += 1

    section("4. Annual / Recurring")
    for group in ["Software Licensing and Maintenance", "Analytics and Report Generation", "HCP Level report"]:
        line(group, f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$C$5:$C${last_data_row},"{group}")')
    line("Total annual recurring amount", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Annual / Recurring")', bold=True)
    row += 1

    section("5. Pass Through Cost")
    for item in [
        "Data Cost",
        "Site Overheads",
        "Doc Hon",
        "Site Support",
        "Printing & Stationary",
        "Travel and Logistics",
        "EC Fee",
    ]:
        line(item, f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Pass Through Cost",\'Activity Matrix\'!$D$5:$D${last_data_row},"{item}")')
    line("Total Year 1 Pass Through Cost before tax", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Pass Through Cost",\'Activity Matrix\'!$B$5:$B${last_data_row},"Year 1")+SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Pass Through Cost",\'Activity Matrix\'!$B$5:$B${last_data_row},"Annual / Recurring")', bold=True)
    row += 1

    section("6. Commercial Summary")
    summary_base = row
    summary_lines = [
        ("One-time setup cost before tax", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"One Time Set Up Cost")'),
        ("Implementation and execution Year 1 before tax", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Implementation and Execution")'),
        ("Annual / recurring professional fees before tax", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Annual / Recurring")'),
        ("Pass Through Cost Year 1 before tax", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Pass Through Cost",\'Activity Matrix\'!$B$5:$B${last_data_row},"Year 1")+SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Pass Through Cost",\'Activity Matrix\'!$B$5:$B${last_data_row},"Annual / Recurring")'),
        ("Total Year 1 before tax", f"=E{summary_base}+E{summary_base+1}+E{summary_base+2}+E{summary_base+3}"),
        ("Tax", f"=E{summary_base+4}*tax_rate"),
        ("Total Year 1 including tax", f"=E{summary_base+4}+E{summary_base+5}"),
        ("Year 2 onwards professional fee before tax", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Annual / Recurring")+SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Year 2 onwards")'),
        ("Year 2 onwards Pass Through Cost before tax", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Pass Through Cost",\'Activity Matrix\'!$B$5:$B${last_data_row},"Year 2 onwards")+SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Pass Through Cost",\'Activity Matrix\'!$B$5:$B${last_data_row},"Annual / Recurring")'),
        ("Year 2 onwards total including tax", f"=(E{summary_base+7}+E{summary_base+8})*(1+tax_rate)"),
        ("Per-hospital onboarding add-on", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Implementation and Execution")/num_hospitals'),
        ("Per additional HCP report cost", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$C$5:$C${last_data_row},"HCP Level report")/hcp_reports_per_year'),
    ]
    summary_start = row
    for label, formula in summary_lines:
        line(label, formula)
    for r in range(summary_start, row):
        if r in [summary_start + 4, summary_start + 6, summary_start + 9]:
            style_section_row(ws, r, 1, 6, fill=TOTAL_FILL)

    row += 1
    ws.cell(row, 1, "Note")
    ws.cell(
        row,
        2,
        "All commercials are indicative and subject to final scope, hospital count, reporting complexity, implementation approach, and agreed Pass Through Cost assumptions. Pass Through Cost is presented separately from professional service fees and may be billed at actuals or as per agreed commercial assumptions.",
    )
    ws.merge_cells(start_row=row, start_column=2, end_row=row + 1, end_column=6)
    ws.cell(row, 2).alignment = Alignment(wrap_text=True, vertical="top")
    style_section_row(ws, row, 1, 6, fill=SECTION_FILL)

    add_borders(ws, 4, row + 1, 1, 6)
    set_widths(ws, {"A": 32, "B": 20, "C": 20, "D": 18, "E": 18, "F": 72})
    ws.freeze_panes = "A4"


def build_summary(wb: Workbook, last_data_row: int) -> None:
    ws = wb["Summary"]
    style_title(ws, "Management Summary", "High-level view of assumptions, costs, and economics.", 8)

    row = 4
    ws.cell(row, 1, "Input Assumptions")
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=4)
    style_section_row(ws, row, 1, 4)
    inputs = [
        ("Hospitals", "=num_hospitals"),
        ("HCP reports per year", "=hcp_reports_per_year"),
        ("HCP report frequency", "=hcp_report_frequency"),
        ("Tax rate", "=tax_rate"),
        ("Commercial markup", "=commercial_markup"),
        ("Contingency", "=contingency_rate"),
    ]
    for idx, (label, formula) in enumerate(inputs, start=row + 1):
        ws.cell(idx, 1, label)
        ws.cell(idx, 2, formula)
        if "rate" in label.lower() or "markup" in label.lower() or "contingency" in label.lower():
            ws.cell(idx, 2).number_format = PCT_FORMAT

    row = 13
    ws.cell(row, 1, "Cost by Bucket")
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=4)
    style_section_row(ws, row, 1, 4)
    buckets = ["One Time Set Up Cost", "Implementation and Execution", "Annual / Recurring", "Year 2 onwards", "Pass Through Cost"]
    for idx, bucket in enumerate(buckets, start=row + 1):
        ws.cell(idx, 1, bucket)
        ws.cell(idx, 2, f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},A{idx})')
        ws.cell(idx, 2).number_format = INR_FORMAT

    row = 13
    ws.cell(row, 5, "Cost by Year")
    ws.merge_cells(start_row=row, start_column=5, end_row=row, end_column=8)
    style_section_row(ws, row, 5, 8)
    year_lines = [
        ("Year 1 Before Tax", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"One Time Set Up Cost")+SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Implementation and Execution")+SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Annual / Recurring")+SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Pass Through Cost",\'Activity Matrix\'!$B$5:$B${last_data_row},"Year 1")+SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Pass Through Cost",\'Activity Matrix\'!$B$5:$B${last_data_row},"Annual / Recurring")'),
        ("Year 1 Including Tax", "=F14*(1+tax_rate)"),
        ("Year 2 Onwards Before Tax", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Annual / Recurring")+SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Year 2 onwards")+SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Pass Through Cost",\'Activity Matrix\'!$B$5:$B${last_data_row},"Year 2 onwards")+SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Pass Through Cost",\'Activity Matrix\'!$B$5:$B${last_data_row},"Annual / Recurring")'),
        ("Year 2 Onwards Including Tax", "=F16*(1+tax_rate)"),
    ]
    for idx, (label, formula) in enumerate(year_lines, start=row + 1):
        ws.cell(idx, 5, label)
        ws.cell(idx, 6, formula)
        ws.cell(idx, 6).number_format = INR_FORMAT

    row = 21
    ws.cell(row, 1, "Top 5 Largest Cost Drivers")
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=8)
    style_section_row(ws, row, 1, 8)
    headers = ["Rank", "Sub-Activity", "Role", "Cost Bucket", "Total Before Tax"]
    for col, header in enumerate(headers, 1):
        ws.cell(row + 1, col, header)
    style_headers(ws, row + 1, 1, 5)
    for idx in range(1, 6):
        r = row + 1 + idx
        ws.cell(r, 1, idx)
        ws.cell(r, 2, f'=INDEX(\'Activity Matrix\'!$D$5:$D${last_data_row},MATCH(LARGE(\'Activity Matrix\'!$N$5:$N${last_data_row},A{r}),\'Activity Matrix\'!$N$5:$N${last_data_row},0))')
        ws.cell(r, 3, f'=INDEX(\'Activity Matrix\'!$E$5:$E${last_data_row},MATCH(LARGE(\'Activity Matrix\'!$N$5:$N${last_data_row},A{r}),\'Activity Matrix\'!$N$5:$N${last_data_row},0))')
        ws.cell(r, 4, f'=INDEX(\'Activity Matrix\'!$A$5:$A${last_data_row},MATCH(LARGE(\'Activity Matrix\'!$N$5:$N${last_data_row},A{r}),\'Activity Matrix\'!$N$5:$N${last_data_row},0))')
        ws.cell(r, 5, f'=LARGE(\'Activity Matrix\'!$N$5:$N${last_data_row},A{r})')
        ws.cell(r, 5).number_format = INR_FORMAT

    row = 30
    ws.cell(row, 1, "Per-Hospital Economics")
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=4)
    style_section_row(ws, row, 1, 4)
    economics = [
        ("Implementation per hospital before tax", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Implementation and Execution")/num_hospitals'),
        ("Pass Through Cost per hospital before tax", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Pass Through Cost")/num_hospitals'),
        ("Year 1 per hospital including tax", "=F15/num_hospitals"),
        ("Year 2 onwards per hospital including tax", "=F17/num_hospitals"),
    ]
    for idx, (label, formula) in enumerate(economics, start=row + 1):
        ws.cell(idx, 1, label)
        ws.cell(idx, 2, formula)
        ws.cell(idx, 2).number_format = INR_FORMAT

    ws.cell(row, 5, "Per-Report Economics")
    ws.merge_cells(start_row=row, start_column=5, end_row=row, end_column=8)
    style_section_row(ws, row, 5, 8)
    ws.cell(row + 1, 5, "Per HCP level report before tax")
    ws.cell(row + 1, 6, f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$C$5:$C${last_data_row},"HCP Level report")/hcp_reports_per_year')
    ws.cell(row + 2, 5, "Per HCP level report including tax")
    ws.cell(row + 2, 6, f"=F{row+1}*(1+tax_rate)")
    ws.cell(row + 3, 5, "Data Cost per record / patient")
    ws.cell(row + 3, 6, "=ptc_data_cost_per_record*(1+pass_through_cost_markup)*(1+pass_through_cost_contingency)")
    ws.cell(row + 1, 6).number_format = INR_FORMAT
    ws.cell(row + 2, 6).number_format = INR_FORMAT
    ws.cell(row + 3, 6).number_format = INR_FORMAT

    row = 37
    ws.cell(row, 1, "Year 1 vs Year 2 Onwards Comparison")
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=8)
    style_section_row(ws, row, 1, 8)
    comparison = [
        ("Year 1 Including Tax", "=F15"),
        ("Year 2 Onwards Including Tax", "=F17"),
        ("Difference", "=B38-B39"),
        ("Year 2 as % of Year 1", "=B39/B38"),
    ]
    for idx, (label, formula) in enumerate(comparison, start=row + 1):
        ws.cell(idx, 1, label)
        ws.cell(idx, 2, formula)
        ws.cell(idx, 2).number_format = PCT_FORMAT if "as %" in label else INR_FORMAT

    ws.cell(44, 1, "Professional Fees vs Pass Through Cost")
    ws.merge_cells(start_row=44, start_column=1, end_row=44, end_column=8)
    style_section_row(ws, 44, 1, 8)
    split_lines = [
        ("Professional fees before tax", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"<>Pass Through Cost")'),
        ("Pass Through Cost before tax", f'=SUMIFS(\'Activity Matrix\'!$N$5:$N${last_data_row},\'Activity Matrix\'!$A$5:$A${last_data_row},"Pass Through Cost")'),
        ("Pass Through Cost visibility note", "Pass Through Cost visibility is separated to improve commercial transparency and billing clarity."),
    ]
    for idx, (label, formula) in enumerate(split_lines, start=45):
        ws.cell(idx, 1, label)
        ws.cell(idx, 2, formula)
        if idx < 47:
            ws.cell(idx, 2).number_format = INR_FORMAT

    ws.cell(50, 1, "Disclaimer")
    ws.merge_cells(start_row=50, start_column=1, end_row=50, end_column=8)
    style_section_row(ws, 50, 1, 8, fill=TOTAL_FILL)
    ws.cell(51, 1, "All values are illustrative and configurable. Final commercials should be validated against confirmed program scope, contracting assumptions, and agreed Pass Through Cost treatment.")
    ws.merge_cells(start_row=51, start_column=1, end_row=52, end_column=8)
    ws.cell(51, 1).alignment = Alignment(wrap_text=True, vertical="top")

    add_borders(ws, 4, 52, 1, 8)
    set_widths(ws, {"A": 34, "B": 22, "C": 28, "D": 28, "E": 34, "F": 22, "G": 18, "H": 18})
    ws.freeze_panes = "A4"


def polish_workbook(wb: Workbook) -> None:
    for ws in wb.worksheets:
        ws.sheet_view.showGridLines = False
        for row in ws.iter_rows():
            for cell in row:
                font = copy(cell.font)
                font.name = "Aptos"
                cell.font = font
                if cell.value is not None:
                    cell.alignment = Alignment(
                        horizontal=cell.alignment.horizontal or "left",
                        vertical=cell.alignment.vertical or "top",
                        wrap_text=True,
                    )
        for row_idx in range(1, ws.max_row + 1):
            ws.row_dimensions[row_idx].height = max(ws.row_dimensions[row_idx].height or 18, 18)

    for sheet in ["Controls", "Role Rates", "Activity Matrix", "Sponsor Quote", "Summary"]:
        ws = wb[sheet]
        for row in ws.iter_rows():
            for cell in row:
                if cell.number_format in [INR_FORMAT, INR_LAKH_FORMAT]:
                    cell.alignment = Alignment(horizontal="right", vertical="top", wrap_text=True)

    wb.calculation.calcMode = "auto"
    wb.calculation.fullCalcOnLoad = True
    wb.calculation.forceFullCalc = True


def build_workbook() -> Workbook:
    wb = Workbook()
    wb.remove(wb.active)
    for sheet_name in SHEETS:
        wb.create_sheet(sheet_name)

    build_controls(wb)
    build_role_rates(wb)
    last_data_row = build_activity_matrix(wb)
    build_sponsor_quote(wb, last_data_row)
    build_summary(wb, last_data_row)
    polish_workbook(wb)
    return wb


def main() -> None:
    wb = build_workbook()
    wb.save(OUTPUT_FILE)

    # Quick local validation: ensure file opens and required sheet order is intact.
    check = load_workbook(OUTPUT_FILE, data_only=False)
    if check.sheetnames != SHEETS:
        raise RuntimeError(f"Unexpected sheet order: {check.sheetnames}")

    print(f"Created workbook: {OUTPUT_FILE}")


if __name__ == "__main__":
    main()
