- dashboard: job_application_analytics
  title: Job Application Analytics & Pipeline Tracker
  layout: newspaper
  preferred_viewer: dashboards-next
  description: "Executive LookML dashboard for tracking job applications, ATS match scores, interviews, and portal performance."

  filters:
    - name: Date
      title: Application Date
      type: field_filter
      default_value: "90 days"
      allow_multiple_values: true
      required: false
      explore: applications
      field: applications.application_date

    - name: Status
      title: Application Status
      type: field_filter
      default_value: ""
      allow_multiple_values: true
      required: false
      explore: applications
      field: applications.status

    - name: Platform
      title: Job Platform
      type: field_filter
      default_value: ""
      allow_multiple_values: true
      required: false
      explore: applications
      field: applications.platform_clean

    - name: Category
      title: Portal Category
      type: field_filter
      default_value: ""
      allow_multiple_values: true
      required: false
      explore: applications
      field: applications.portal_category_clean

  elements:
    # --- Row 0: KPI Scorecards ---
    - name: kpi_total_applications
      title: Total Applications
      model: job_analytics
      explore: applications
      type: single_value
      fields: [applications.total_applications]
      listen:
        Date: applications.application_date
        Status: applications.status
        Platform: applications.platform_clean
        Category: applications.portal_category_clean
      row: 0
      col: 0
      width: 6
      height: 4

    - name: kpi_interviews
      title: Interviews & HR Screening
      model: job_analytics
      explore: applications
      type: single_value
      fields: [applications.interview_count]
      listen:
        Date: applications.application_date
        Platform: applications.platform_clean
        Category: applications.portal_category_clean
      row: 0
      col: 6
      width: 6
      height: 4

    - name: kpi_rejected
      title: Rejected
      model: job_analytics
      explore: applications
      type: single_value
      fields: [applications.rejected_count]
      listen:
        Date: applications.application_date
        Platform: applications.platform_clean
        Category: applications.portal_category_clean
      row: 0
      col: 12
      width: 6
      height: 4

    - name: kpi_avg_ats
      title: Avg Final ATS Score
      model: job_analytics
      explore: applications
      type: single_value
      fields: [applications.avg_final_ats_score]
      listen:
        Date: applications.application_date
        Status: applications.status
        Platform: applications.platform_clean
        Category: applications.portal_category_clean
      row: 0
      col: 18
      width: 6
      height: 4

    # --- Row 4: Status Donut & Platform Bar ---
    - name: status_breakdown
      title: Applications by Status
      model: job_analytics
      explore: applications
      type: looker_pie
      fields: [applications.status, applications.total_applications]
      sorts: [applications.total_applications desc]
      value_labels: legend
      label_type: labPer
      inner_radius: 50
      listen:
        Date: applications.application_date
        Platform: applications.platform_clean
        Category: applications.portal_category_clean
      row: 4
      col: 0
      width: 10
      height: 8

    - name: platform_breakdown
      title: Applications by Platform
      model: job_analytics
      explore: applications
      type: looker_bar
      fields: [applications.platform_clean, applications.total_applications]
      sorts: [applications.total_applications desc]
      limit: 15
      listen:
        Date: applications.application_date
        Status: applications.status
        Category: applications.portal_category_clean
      row: 4
      col: 10
      width: 14
      height: 8

    # --- Row 12: Daily Trend & India vs International ---
    - name: daily_trend
      title: Daily Application Velocity
      model: job_analytics
      explore: applications
      type: looker_line
      fields: [applications.application_date, applications.total_applications]
      sorts: [applications.application_date asc]
      listen:
        Date: applications.application_date
        Status: applications.status
        Platform: applications.platform_clean
        Category: applications.portal_category_clean
      row: 12
      col: 0
      width: 14
      height: 7

    - name: category_breakdown
      title: India vs International Split
      model: job_analytics
      explore: applications
      type: looker_column
      fields: [applications.portal_category_clean, applications.total_applications]
      sorts: [applications.total_applications desc]
      listen:
        Date: applications.application_date
        Status: applications.status
        Platform: applications.platform_clean
      row: 12
      col: 14
      width: 10
      height: 7

    # --- Row 19: Full Applications Detail Table ---
    - name: applications_detail_grid
      title: Detailed Application Tracker
      model: job_analytics
      explore: applications
      type: looker_grid
      fields: [
        applications.application_date,
        applications.company_name,
        applications.job_title,
        applications.platform_clean,
        applications.portal_category_clean,
        applications.status,
        applications.location,
        applications.final_ats_score,
        applications.recruiter_email,
        applications.notes
      ]
      sorts: [applications.application_date desc]
      limit: 200
      listen:
        Date: applications.application_date
        Status: applications.status
        Platform: applications.platform_clean
        Category: applications.portal_category_clean
      row: 19
      col: 0
      width: 24
      height: 10
