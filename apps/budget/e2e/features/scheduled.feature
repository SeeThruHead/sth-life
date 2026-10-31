Feature: Scheduled transactions
  A transaction that repeats is saved as a schedule. It waits at the top of the account's register on its
  next date, touches no balance until it is entered, and entering it records the transaction and moves the
  schedule to its next date.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the category group "Bills"
    And I add the category "Rent" to "Bills"

  Scenario: A monthly schedule waits at the top of the register and is entered when I say
    When I schedule "Landlord" spending "1200.00" in "Rent" every "Every month" from tomorrow on "Chequing"
    Then "Landlord" on "Chequing" is scheduled 0 months after tomorrow
    And the account "Chequing" shows "$1,000.00"
    And the server stores the phone's "v1.ScheduleSaved"
    When I enter the scheduled "Landlord" on "Chequing" now
    Then the register has an uncleared "Landlord" of "$1,200.00" in "Rent" with the memo ""
    And the account "Chequing" shows "-$200.00"
    And "Landlord" on "Chequing" is scheduled 1 months after tomorrow
    And the server stores the phone's "v1.ScheduledEntered"
    When I reload the page
    Then "Landlord" on "Chequing" is scheduled 1 months after tomorrow

  Scenario: A schedule can't start today
    When I schedule "Landlord" spending "1200.00" in "Rent" every "Every month" from today on "Chequing"
    Then I see "A schedule starts after today"
    And nothing is scheduled on "Chequing"
